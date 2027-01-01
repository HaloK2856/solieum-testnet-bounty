# Fixed vulnerable sample — `value_drain.cradle`

Cradle Studio ships six (now nine) deliberately vulnerable CradleScript examples under
**Vulnerable samples — USVE demos**. This is a fix for `value_drain.cradle`, forked in the
Studio and compiled back to a clean USVE report.

- Original sample as shipped: [`value_drain.original.cradle`](value_drain.original.cradle)
- Fixed contract: [`value_drain.fixed.cradle`](value_drain.fixed.cradle)

## What the original does wrong

```cradle
funded action fund() {
    pool = checked_add(pool, received);
}

action drain(to: address, amount: u64) {
    dispatch(to, amount);
}

read action available() -> amount { give pool; }
```

`pool` tracks the contract's native balance, and `fund()` lets anyone top it up. `drain()`
then sends native value to an arbitrary address with two things missing:

1. **No authorization.** There is no `ensure(sender == owner, NotOwner)`. Anyone can call
   `drain` with their own address as `to`.
2. **No accounting or bound check.** `pool` is never reduced, and `amount` is never compared
   against `pool`. A caller can ask for more than the contract holds in one call, take the
   whole balance, and `available()` still reports the old pool size.

So the attack is simply: call `fund()` (or wait for someone else to fund it), then call
`drain(attacker, pool)` — or any larger number — and keep the lamports. Nothing in the
contract stops a caller from repeating that with every deposit that arrives.

USVE flags it as `USVE-VALUEOUT-001` (High, blocking): native value leaves the contract in
a function with no caller-based guard. The compiler also reports two notes:
`USVE-EVT-001` (no event on `fund`) and `USVE-DEADSTATE-001` (`owner` declared but never
read). The original compiled with **3 findings** and 1 blocking finding in Cradle Studio.

## The fix

```cradle
signal Funded(by: address, amount: amount);
signal Drained(to: address, amount: amount);

funded action fund() {
    pool = checked_add(pool, received);
    announce Funded(sender, received);
}

action drain(to: address, amount: amount) {
    ensure(sender == owner, NotOwner);
    ensure(pool >= amount, Insufficient);
    pool = checked_sub(pool, amount);
    dispatch(to, amount);
    announce Drained(to, amount);
}

read action available() -> amount { give pool; }
```

- **Owner-only withdrawal.** `ensure(sender == owner, NotOwner)` is the authorization the
  original never had. The deployer becomes `owner` in `setup`, and only that caller can move
  funds out. This is what clears `USVE-VALUEOUT-001`.
- **Accounting before the payout.** `ensure(pool >= amount, Insufficient)` plus
  `pool = checked_sub(pool, amount)` before `dispatch` means the books are updated before
  the transfer (checks-effects-interactions) and the contract can never pay out more than it
  recorded. `available()` now reflects what is actually left.
- **Portable amount type.** The original took `amount: u64` while `pool` is `amount`
  (`uint256` on EVM, `u64` on Solana). The fixed signature uses `amount: amount` so the
  comparison and subtraction are the same width on every target.
- **Events and the owner slot.** `Funded` and `Drained` clear `USVE-EVT-001`; reading `owner`
  in the guard clears `USVE-DEADSTATE-001`.

No function was removed: `fund`, `drain` and `available` are all still there with the same
entry points, and `drain` still pays whichever address the owner passes.

## Verification

Compiled in Solve · Cradle Studio (CradleScript, Solieum mode):

- **0 USVE findings**, security gate passed (`ValueDrain — 0 finding(s), clean`)
- EVM bytecode 1,508 bytes; generated Solana program 11,843 bytes
- The Studio's compiler header warning at the top of the file is gone
