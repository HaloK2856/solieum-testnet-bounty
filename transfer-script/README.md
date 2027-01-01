# Transfer script

Sends three real transfers on the Solieum public testnet (chain 6666), reads each
result back from the chain, then sends one deliberately failing transaction and
prints the error Solieum returns at submit.

```bash
cd transfer-script
npm install
node transfer.mjs
```

The script uses `@solana/web3.js` 1.x and a Connection at the `processed`
commitment. It signs locally and submits with `sendRawTransaction` (never
`sendTransaction(tx, [payer])`), takes blockhashes from
`getLatestBlockhash("processed")`, and confirms by polling
`getSignatureStatuses` because the endpoint has no websocket and does not serve
`getTransaction` / `getBlock`.

`payer.json` is a testnet-only wallet created by Solieum's faucet demo feature
in a browser. It holds test SOL from `faucet.solieum.com/testnet/` and has no
value. To use your own wallet, set `PAYER_KEYPAIR` to a JSON array of 64 bytes
or replace `payer.json`.

The failing transaction tries to send more lamports than the payer holds. The
node rejects it at admission, so it never earns a signature, pays no fee, and
the script prints the refusal as returned by the RPC.
