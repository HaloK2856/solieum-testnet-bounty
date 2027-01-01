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

## Demo video

A two-minute walkthrough of the repository and the deployed program:
[`demo/solieum-demo.mp4`](demo/solieum-demo.mp4) (also as
[`demo/solieum-demo.webm`](demo/solieum-demo.webm)). The recording is scripted in
[`demo/record-demo.mjs`](demo/record-demo.mjs) and drives the public GitHub and explorer
pages in headless Chromium, so every frame shows the real pages.

Chapters: repository home · README (Task 1 transfers and the refused transaction) ·
`builder_log.cradle` · `program-info.md` · the program on the Solieum explorer (executable,
6 transactions) · the `Init` test transaction and its state account · the fixed
`value_drain.cradle` · the friction report.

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

### The recorded run

The workflow ran on 2027-01-01 at 07:20 UTC from the Actions tab. Payer:
`9vGE4NgxRNKZ482yKiwwozrVtDdMHfcj73T5bbART8PF`, starting with 0.1 test SOL from the
testnet faucet.

| # | Time (UTC) | Amount | Solieum transaction | Block | Settlement on Solana |
|---|---|---|---|---|---|
| 1 | 07:20:05 | 0.002 SOL | [4xvux4FZ…WrU1WtHL](https://explorer.testnet.solieum.com/tx/4xvux4FZEDipAsCE3iX1kP9yu6JFZFranFMgnRmSNZXsukap6wgwa6bzAVJEN584aTETb53Uhhodz1WcWrU1WtHL) | [1330](https://explorer.testnet.solieum.com/block/1330) | [Solana Explorer](https://explorer.solana.com/tx/2Cf7aozv65QCdEcnDMRdygdsviNquLfkpQhCUJ1kVWSsv1Pu5taTuAdF3SY4LDQvxHMcBRuaBhMmaQ9PXVQMnf9y?cluster=devnet) · [Solscan](https://solscan.io/tx/2Cf7aozv65QCdEcnDMRdygdsviNquLfkpQhCUJ1kVWSsv1Pu5taTuAdF3SY4LDQvxHMcBRuaBhMmaQ9PXVQMnf9y?cluster=devnet) |
| 2 | 07:20:12 | 0.002 SOL | [mMg6DHfT…hvxF3So2](https://explorer.testnet.solieum.com/tx/mMg6DHfTjNa384v1JVUXFDrq5DFCHp9RH2LHoiJXDm5yMUcKd73roQ4PsCSRCz9WVXAsLpfbsSXNWbevhxF3So2) | [1331](https://explorer.testnet.solieum.com/block/1331) | [Solana Explorer](https://explorer.solana.com/tx/5oi56LoHP2hfz4hGpo3Uf8BCk44wMSTzXosTkVznfmWMbp9MQQX6tL6zwubZWuncMaXMWMaqgx56tvrnz36bvMHJ?cluster=devnet) · [Solscan](https://solscan.io/tx/5oi56LoHP2hfz4hGpo3Uf8BCk44wMSTzXosTkVznfmWMbp9MQQX6tL6zwubZWuncMaXMWMaqgx56tvrnz36bvMHJ?cluster=devnet) |
| 3 | 07:20:17 | 0.002 SOL | [1yfjhL3a…ry41QX9](https://explorer.testnet.solieum.com/tx/1yfjhL3a4EEgikVhhB63tvMQDo8E4CWf3oUNTnMMvymtoFhM7oo2VWngaXpQjDvNDb7Ah93K6QSsw4LEry41QX9) | [1332](https://explorer.testnet.solieum.com/block/1332) | [Solana Explorer](https://explorer.solana.com/tx/3nfrKtuPjtfVeDLJ6LJcYeQQ3ZNwGx17of2hoG3UAYrvzDLVLyX9LgqvU18R1wXAhx9Z5CkVZEn1nSR6VWHVQxjo?cluster=devnet) · [Solscan](https://solscan.io/tx/3nfrKtuPjtfVeDLJ6LJcYeQQ3ZNwGx17of2hoG3UAYrvzDLVLyX9LgqvU18R1wXAhx9Z5CkVZEn1nSR6VWHVQxjo?cluster=devnet) |

Each row's Solana links are the block's "Settlement to Solana" commitment transaction: the
batch is published and the state root committed in one Solana devnet transaction. The three
blocks settled within seconds and are in state `committed` (the 48-hour challenge window was
still open when this was written). The raw receipts are in
[`transfer-script/results.json`](transfer-script/results.json) and the settlement details read
from the testnet explorer are in [`transfer-script/settlement.json`](transfer-script/settlement.json).

The deliberately failing transaction asked to transfer **1.093985 SOL** from a wallet holding
0.093985 SOL. Solieum refused it at submit with the System Program's own error:

```
Transaction simulation failed: Error processing Instruction 0: custom program error: 0x1.
Program 11111111111111111111111111111111 invoke [1]
Transfer: insufficient lamports 93980000, need 1093985000
Program 11111111111111111111111111111111 failed: custom program error: 0x1
```

The payer's balance was 93,985,000 lamports before the attempt and 93,985,000 after:
**0 lamports charged, no on-chain signature**. The full error object is in
`results.json` under `failure`.

## Task 2 — BuilderLog contract (CradleScript)

[`contract/builder_log.cradle`](contract/builder_log.cradle) is a small on-chain build log:

- `checkIn(note)` — any caller records a check-in with an arbitrary note number; the total
  count goes up and the event logs the caller, the note and the new total.
- `reset()` — the owner (the deployer) clears the round.
- `totalCheckIns()` / `lastBuilder()` — read-only views.

It compiles in Solve · Cradle Studio (Solieum mode) with a clean USVE report: **0 findings**,
security gate passed. Generated artifacts and the build are in [`contract/build/`](contract/build/).

### Deployed on Solieum devnet (chain 1111)

- Program: [`9CGdMW3WvjFWJ8fuHSTxPhACP8NjaAnLEH6NoVJBZLUh`](https://explorer.solieum.com/address/9CGdMW3WvjFWJ8fuHSTxPhACP8NjaAnLEH6NoVJBZLUh)
- Deploy transaction: [`GM3QucXU…oFqZmVte`](https://explorer.solieum.com/tx/GM3QucXU1khazqhF11vPX8AFgjmHPYXEPQP7icRXm3GJvNCGvzFg7ThuvD5qmuWoNZ4fzwo7T7ihoGnoFqZmVte) — block 3140
- Program owner: `BPFLoaderUpgradeab1e11111111111111111111111`

The deployed `.so` is the one built in GitHub Actions (`contract/build/out/builder_log.so`,
12,080 bytes). It was put on chain with
[`contract/deploy-program.mjs`](contract/deploy-program.mjs) — `@solana/web3.js` against the
devnet RPC, using the upgradeable BPF loader (`createBuffer` → 15 `Write` chunks →
`DeployWithMaxDataLen`) — run by `.github/workflows/deploy-program.yml` from a wallet
holding test SEU from the devnet faucet.

### Test transactions

| # | Instruction | Block | Transaction | State after |
|---|---|---|---|---|
| 1 | `Init` | 3141 | [`3Gt5ZsqH…2hfLC72`](https://explorer.solieum.com/tx/3Gt5ZsqH3D535q45mDxnBLv69wm18DjCS2doH1A6dvofz5KXEaF9G3ftzSEdVNJYvt6ruXEvrw7PiAEiU2hfLC72) | initialized, total 0 |
| 2 | `checkIn(101)` | 3142 | [`27pYz6iE…fcHm42T`](https://explorer.solieum.com/tx/27pYz6iEZjHpfjGjn7Y9LXkpYca8Pop6C1qfKjvYCFy4BJ9Gh77qg5Zvo5pAYnY3YcPuJnyZ3VHMCzRmbfcHm42T) | total 1 |
| 3 | `checkIn(202)` | 3143 | [`2wzwzLmw…n3vJPsh`](https://explorer.solieum.com/tx/2wzwzLmwyBrv4ydtMDr81MLHoC8CkJ9kvySs5bN3v3vtMwMPJhczpmaYFnWp3qieMRUdeqgZWEobmFTJ9n3vJPsh) | total 2 |
| 4 | `checkIn(303)` | 3144 | [`4iHQgQ5m…F3FxxRa`](https://explorer.solieum.com/tx/4iHQgQ5m2kpZAo7nyRKFkj6kf4QctVLVPeczx4q5vMSa9Fn2ZsHkvd6DP48HCh7qAcQPtfz1YjWmoVe4kF3FxxRa) | total 3 |
| 5 | `reset()` | 3145 | [`JaiPwBfL…XijMiJ9`](https://explorer.solieum.com/tx/JaiPwBfLnPJT9kFk2Dizk42f4avVJ9wUS4VRJJ5xLxbetiA6shjo7TVDix4bZyPwSWmMX81W7cWPJk7aXijMiJ9) | total 0 |

All five are confirmed on chain 1111 and the state was read back after each one. Links,
the state account, and the deploy details are in [`contract/program-info.md`](contract/program-info.md);
the raw records are in [`contract/deploy-results.json`](contract/deploy-results.json) and
[`contract/test-results.json`](contract/test-results.json).

## Task 3 — fixed `value_drain.cradle`

The write-up, the original sample and the fixed contract are in [`fixed-sample/`](fixed-sample/).
In short: the original `drain()` let anyone send the contract's native value to any address,
with no owner check and no change to the `pool` accounting. The fix adds the owner guard,
checks and subtracts from `pool` before dispatching the payment, and emits events. It keeps
`fund`, `drain` and `available` and compiles with 0 USVE findings.

## Task 4 — friction report

See [`friction-report.md`](friction-report.md).

## Run it yourself

Task 1, the testnet transfer script (chain 6666, Node 20+):

```bash
cd transfer-script
npm install
node transfer.mjs
```

Task 2, the devnet test client (chain 1111; sends Init, three checkIn and one reset to the
deployed program — the payer in `transfer-script/payer.json` needs a little test SEU from
<https://faucet.solieum.com/>):

```bash
cd contract
npm install
node test-program.mjs
```

Both also run in GitHub Actions: `.github/workflows/testnet-transfers.yml` and
`.github/workflows/contract-test-txs.yml`.

