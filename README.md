# Solieum Testnet Builder Bounty — submission

My entry for the [Solieum - Solana Layer2 Testnet Builder Bounty](https://dorahacks.io/hackathon/solieum-testnet-bounty/detail)
on DoraHacks.

The four tasks:

1. **Testnet transfers** — a `@solana/web3.js` script for the Solieum public testnet (chain 6666)
   that sends real transfers, reads the results back, and demonstrates Solieum's admission-time
   refusal of a failing transaction. See [`transfer-script/`](transfer-script/).
2. **CradleScript contract** — `BuilderLog`, written and compiled in
   [Solve · Cradle Studio](https://cradle.solvelang.com/), deployed to the Solieum public devnet
   (chain 1111), with test transactions. See [`contract/`](contract/).
3. **Fixed vulnerable sample** — `value_drain.cradle`, forked and fixed so the USVE warning
   disappears while the contract keeps its functionality. See [`fixed-sample/`](fixed-sample/).
4. **Friction report** — what got in the way, with steps to repeat each issue. See
   [`friction-report.md`](friction-report.md).

All coins used here are testnet coins with no value. Nothing in this repository is mainnet
advice or a claim about any token.

## Task 1 — testnet transfers

The script in `transfer-script/transfer.mjs` uses `@solana/web3.js` 1.x against
`https://rpc.testnet.solieum.com/solana` with the `processed` commitment. It checks the
genesis hash, sends three real transfers, polls `getSignatureStatuses` for each, reads the
balances back with `getBalance`, and finally submits one transaction that is guaranteed to
fail (it tries to send more lamports than the payer holds). The refusal is printed as
returned by the node; the transaction gets no signature and pays no fee.

Run it yourself:

```bash
cd transfer-script
npm install
node transfer.mjs
```

The run recorded in this repository is in [`transfer-script/results.json`](transfer-script/results.json).
The GitHub Actions run that produced it is under the **Actions** tab.

<!-- RESULTS-TASK-1 -->

## Task 2 — BuilderLog contract (CradleScript)

[`contract/builder_log.cradle`](contract/builder_log.cradle) is a small on-chain build log:

- `checkIn(note)` — any caller records a check-in with an arbitrary note number; the total
  count goes up and the event logs the caller, the note and the new total.
- `reset()` — the owner (the deployer) clears the round.
- `totalCheckIns()` / `lastBuilder()` — read-only views.

It compiles in Solve · Cradle Studio (Solieum mode) with a clean USVE report: **0 findings**,
security gate passed. Generated artifacts and the build are in [`contract/build/`](contract/build/).

<!-- RESULTS-TASK-2 -->

## Task 3 — fixed `value_drain.cradle`

The write-up, the original sample and the fixed contract are in [`fixed-sample/`](fixed-sample/).
In short: the original `drain()` let anyone send the contract's native value to any address,
with no owner check and no change to the `pool` accounting. The fix adds the owner guard,
checks and subtracts from `pool` before dispatching the payment, and emits events. It keeps
`fund`, `drain` and `available` and compiles with 0 USVE findings.

## Task 4 — friction report

See [`friction-report.md`](friction-report.md).
