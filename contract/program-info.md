# BuilderLog on Solieum devnet (chain 1111)

Everything on this page happened on the public Solieum devnet, chain 1111. All coins are
test coins and have no value.

| | |
|---|---|
| Program | `9CGdMW3WvjFWJ8fuHSTxPhACP8NjaAnLEH6NoVJBZLUh` |
| ProgramData | `BJnuv2pANCTfoCqjATbzaTanQQNGgjgVU613jiyxFVSp` |
| Explorer | https://explorer.solieum.com/address/9CGdMW3WvjFWJ8fuHSTxPhACP8NjaAnLEH6NoVJBZLUh |
| Program owner | `BPFLoaderUpgradeab1e11111111111111111111111` (upgradeable loader) |
| Deployer / upgrade authority | `9vGE4NgxRNKZ482yKiwwozrVtDdMHfcj73T5bbART8PF` (the faucet wallet in `transfer-script/payer.json`, funded with 10 test SEU from the devnet faucet) |
| Deploy transaction | [`GM3QucXU…oFqZmVte`](https://explorer.solieum.com/tx/GM3QucXU1khazqhF11vPX8AFgjmHPYXEPQP7icRXm3GJvNCGvzFg7ThuvD5qmuWoNZ4fzwo7T7ihoGnoFqZmVte) — block 3140 |
| Program binary | `build/out/builder_log.so`, 12,080 bytes, SHA-256 `bf43e67e7f387c5ea1981da93539679cb22e6cc8d2c39995227813f77ff96fdc` |

## How it was deployed

[`deploy-program.mjs`](deploy-program.mjs) sends the deployment with `@solana/web3.js` and
the upgradeable BPF loader, in `.github/workflows/deploy-program.yml`:

1. create the buffer account and `InitializeBuffer` (0x0),
2. 15 `Write` instructions (0x1) of 850 bytes each, covering the 12,080-byte `.so`,
3. create the program account and `DeployWithMaxDataLen` (0x2) with the program's
   programdata PDA (derived from the program address) and the deployer as upgrade authority.

The recorded run is in [`deploy-results.json`](deploy-results.json); the program address is
also in [`program-id.txt`](program-id.txt). A later run of the same workflow sees the
program already executable and just rewrites those two files.

`Close` on the buffer after `DeployWithMaxDataLen` comes back
`invalid account data for instruction` (the deploy step already drains the buffer); it is
not fatal and is logged as skipped.

## Test transactions

[`test-program.mjs`](test-program.mjs) creates a fresh 73-byte state account, runs `Init` in
the same transaction, then `checkIn(101)`, `checkIn(202)`, `checkIn(303)` and `reset()`,
reading the state account back after every transaction. State account:
`BmqZtR7RetaALkfVp3Mu4ZQoKBrCJWTXZnHtciiZDPc2`.

| # | Instruction | Block | Transaction | State after |
|---|---|---|---|---|
| 1 | `Init` (0x0) | 3141 | [`3Gt5ZsqH…2hfLC72`](https://explorer.solieum.com/tx/3Gt5ZsqH3D535q45mDxnBLv69wm18DjCS2doH1A6dvofz5KXEaF9G3ftzSEdVNJYvt6ruXEvrw7PiAEiU2hfLC72) | initialized, total 0, owner = caller |
| 2 | `checkIn(101)` (0x1) | 3142 | [`27pYz6iE…fcHm42T`](https://explorer.solieum.com/tx/27pYz6iEZjHpfjGjn7Y9LXkpYca8Pop6C1qfKjvYCFy4BJ9Gh77qg5Zvo5pAYnY3YcPuJnyZ3VHMCzRmbfcHm42T) | total 1 |
| 3 | `checkIn(202)` (0x1) | 3143 | [`2wzwzLmw…n3vJPsh`](https://explorer.solieum.com/tx/2wzwzLmwyBrv4ydtMDr81MLHoC8CkJ9kvySs5bN3v3vtMwMPJhczpmaYFnWp3qieMRUdeqgZWEobmFTJ9n3vJPsh) | total 2 |
| 4 | `checkIn(303)` (0x1) | 3144 | [`4iHQgQ5m…F3FxxRa`](https://explorer.solieum.com/tx/4iHQgQ5m2kpZAo7nyRKFkj6kf4QctVLVPeczx4q5vMSa9Fn2ZsHkvd6DP48HCh7qAcQPtfz1YjWmoVe4kF3FxxRa) | total 3 |
| 5 | `reset()` (0x2, owner) | 3145 | [`JaiPwBfL…XijMiJ9`](https://explorer.solieum.com/tx/JaiPwBfLnPJT9kFk2Dizk42f4avVJ9wUS4VRJJ5xLxbetiA6shjo7TVDix4bZyPwSWmMX81W7cWPJk7aXijMiJ9) | total 0 |

All five are `confirmed`, and the state account page is
https://explorer.solieum.com/address/BmqZtR7RetaALkfVp3Mu4ZQoKBrCJWTXZnHtciiZDPc2. The
full records (signatures, slots, decoded state after each instruction) are in
[`test-results.json`](test-results.json).
