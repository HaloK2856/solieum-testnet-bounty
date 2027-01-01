# BuilderLog — compile summary

Compiled in Solve · Cradle Studio (CradleScript, Solieum mode) on 2027-01-02.

- Source: `contract/builder_log.cradle`
- Blueprint: `BuilderLog`
- USVE: **0 findings**, security gate passed
- EVM: 1,574 bytes of bytecode, 11 ABI entries (solc 0.8.35+commit.47b9dedd)
- Solana: 9,258-byte generated program source; state 73 bytes, no maps, `Init` takes no arguments
- Generated Solana artifacts: `contract/build/src/lib.rs` (compiler output), `contract/artifacts/builder_log.abi.json`
- Instructions on the Solana program (Borsh):
  - account list for every instruction: `[0]` caller (signer), `[1]` state account (writable)
  - `0` — `Init` (sets `owner` and `last` to the caller, `total` to 0; runs once per state account)
  - `1` + `u64` LE note — `CheckIn { note }`
  - `2` — `Reset` (owner only)
- State layout (73 bytes): owner `Pubkey` (32) · total `u64` LE (8) · last `Pubkey` (32) · `__initialized` bool (1)
