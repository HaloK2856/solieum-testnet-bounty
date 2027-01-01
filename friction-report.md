# Friction report — Solieum testnet bounty

What got in the way while doing the four tasks, with steps to repeat each issue. I worked
from an iPhone using Solve · Cradle Studio in the browser, the Solieum faucet and explorer,
and GitHub Actions for the Node and Rust builds (no local terminal). Everything below was
hit while doing the tasks in this repository. No security issues are included here.

## The short list

Highest impact first, so the rest of the page can be read in priority order:

1. **Cradle Studio's hosted Solana build fails** — the worker has no `cargo-build-sbf`, so
   every Solana build from the Studio ends there (§1).
2. **A phone browser cannot connect a wallet to the Studio** — only an injected provider
   works, so it has to be the wallet's own in-app browser (§2), and the Studio guide says a
   Solieum chain cannot be deployed by a transaction while the devnet deploys them (§4).
3. **The devnet's upgradeable loader refuses `Close` on the deploy buffer** after
   `DeployWithMaxDataLen`, so a scripted deploy must treat that step as optional (§7).
4. **The two RPC URLs answer in different shapes**, and `getAccountInfo` errors on accounts
   over 128 bytes unless an encoding is passed (§5).
5. The rest: a stale "Active file" label (§3) and small mismatches and papercuts (§6).

## 1. Cradle Studio's hosted Solana build is switched on but has no compiler

The Solieum build box says **"☁ hosted build · deploy in-browser"**, so it looks ready, but
the build itself fails.

Steps to repeat:

1. Open <https://cradle.solvelang.com/>, pick **◆ L2 · devnet — Solieum · SVM L2** and open
   or create a `.cradle` file (I used `builder_log.cradle`).
2. Compile it: the USVE gate passes and the panel shows the Solieum build box.
3. Press **🔨 Build (cargo build-sbf)**.

What happens:

```
✗ build service: this worker has no Solana build toolchain (cargo build-sbf).
  Build the Docker image (see Dockerfile) which installs it.
```

**🚀 Build & put on Solieum** calls the same `/api/solana-build` endpoint, so it fails the
same way unless a `.so` is supplied under **Built program (optional — use this .so instead
of building)**. The serve error only appears after clicking, not when the page says hosted
build is available.

Workaround: compile the emitted `Solana .rs` yourself. Mine is in
`contract/build/src/lib.rs`; GitHub Actions installs `cargo-build-sbf` 4.6.0
(`cargo install cargo-build-sbf --version 4.6.0 --locked`), runs
`cargo build-sbf --arch v0` against `solana-program 1.18.26`, and uploads the resulting
12,080-byte `.so` to the Studio's **Built program** field for the wallet deployment. (`--arch
v0` matters: the devnet reports `apiVersion 1.18.26`, and newer toolchains default to SBPF
versions that runtime rejects.)

## 2. On a phone, the Studio never finds a wallet in a normal browser

The Studio only looks for injected Solana providers (`window.phantom.solana`,
`window.backpack`, `window.solflare`). In Safari (or any in-app browser on iOS) there is no
injected provider, and there is no WalletConnect or mobile deep-link path.

Steps to repeat:

1. On an iPhone, open <https://cradle.solvelang.com/> in Safari (or any browser that is not
   Phantom/Backpack/Solflare's own in-app browser).
2. Pick Solieum mode and open the Compiler panel.
3. Press **🚀 Build & put on Solieum** or expand **🧩 New instance of a deployed program**.

What happens: `connect a wallet first (Backpack is listed first)` — and nothing in the UI
offers a way to connect. The "Get Phantom / Get Backpack / Get Solflare" links in the panel
go to download pages, not to a mobile connection flow.

Workaround: open Cradle Studio inside Phantom's (or Backpack's) built-in browser, where the
provider is injected. (That is a different browser profile, so the Studio workspace you built
in Safari is not there — I had to re-create the file in that browser too.) For the deploy
itself I ended up sending it from a Node script against the same loader instead of the
Studio button — §7 has that path and what it hit.

## 3. Compiler panel shows a stale "Active file"

Steps to repeat:

1. Open `builder_log.cradle` in Studio and compile it.
2. Open `my-value_drain.cradle`, compile it.
3. Switch back to `builder_log.cradle` and press **▶ Compile** again.

What happens: the panel header still reads **Active file: my-value_drain.cradle**, while the
results underneath (ABI 11, EVM bytecode 1,574 bytes, Solana 9,258 B) are for
`builder_log.cradle`. The terminal shows the correct file. It is only a label bug, but when
you are about to deploy it makes you double-check which artifact you are looking at.

## 4. The guide and the Studio disagree about deploying to Solieum

The Studio guide (chapter 12, "Solieum devnet and testnet") says a Solieum chain runs only
the programs its genesis commits and that "nothing deploys one by a transaction"; it shows
`solieum-node genesis ... --program <ID>=<file>.so` commands instead. In practice the public
devnet answers:

```json
"deploys": { "fromBlock": 600, "loader": "BPFLoaderUpgradeab1e11111111111111111111111" }
```

and the Studio's Solieum box has a **Build & put on Solieum** button that deploys through
that loader from the browser wallet. Both things can be true only if the guide is describing
an older chain; as written it reads like the Studio button cannot work. I spent time looking
for a node/genesis path before realizing the direct deploy was live.

Related, smaller mismatch on the same page: chapter 12 says the **Programs (Rust)** builder
gives you a "📦 Download Cargo project (.zip)" with `Cargo.toml` and a README. In the current
Studio the builder only gives **⬇ lib.rs** (plus generated Solidity), and the Compiler's
download menu gives `.rs`/ABI/SARIF files — no `Cargo.toml`. I had to work out the crate
layout and the `solana-program`/toolchain versions myself (see #1).

## 5. The two Solieum RPC URLs answer in different shapes

The network page lists both a wallet RPC (`/solana`) and a node RPC (no path). They are not
interchangeable for standard tooling:

- `https://rpc.devnet.solieum.com/solana` returns Solana-style `{context, value}` results for
  `getBalance`, `getLatestBlockhash`, `getSignatureStatuses`, `getAccountInfo` (with
  `{encoding:"base64"}`) — stock `@solana/web3.js` 1.x works.
- `https://rpc.devnet.solieum.com` (the value the Studio's Solieum RPC box shows) returns a
  flattened `getAccountInfo` with **no `data` field** and no wrapper:

```json
{"dataLen":79589,"executable":false,"lamports":554830320,"nonce":0,"owner":"BPFLoaderUpgradeab1e..."}
```

and `getBalance` / `getLatestBlockhash` / `getSignatureStatuses` also come back unwrapped.
Stock web3.js calls fail on the node URL.

Also, `getAccountInfo` on `/solana` for an account larger than 128 bytes errors unless you
pass an encoding:

```
Encoded binary (base 58) data should be less than 128 bytes, please use Base64 encoding.
```

This is not mentioned in the developer quickstart; it cost me a detour when reading the
program's state account back from my test client.

## 6. Small papercuts

- The bounty text lists **six** vulnerable samples; the Studio's Files panel currently shows
  **nine** under "Vulnerable samples — USVE demos" (the three extra are `dao_drain`,
  `free_tickets`, `payout_pool`). Not a problem, just makes you wonder whether the list is
  the right one.
- The faucet's in-browser demo wallet stores its key as a PKCS#8 base64 string
  (`solieum-demo-key-v1` in `localStorage`), not as a Solana keypair array. To reuse the demo
  wallet in the Node script I had to slice the 32-byte seed out of the PKCS#8 blob and
  rebuild the 64-byte secret key with the public key shown on the page.
- The testnet faucet gives 0.1 SOL per wallet per day, while a testnet (6666) deployment is
  quoted at ~0.2 SOL; the faucet caps you below one deploy unless you bridge from Solana
  devnet. The devnet faucet's 10 SEU/day is comfortable. This is documented on the bounty
  page, but it is easy to hit if you start from the faucet alone.
- `getTransaction` and `getBlock` being unavailable on the testnet wallet RPC is documented
  and fine; the explorer's own JSON-RPC (`getTransactionDetail`, `getBlockDetail`,
  `getBatchDetail`) is the place to get block and settlement details when you need them for
  the write-up.

## 7. Deploying from a script instead: the buffer's `Close` fails after `DeployWithMaxDataLen`

Because the Studio's deploy needs an injected wallet (#2), I put the program on devnet 1111
from a Node script instead: `@solana/web3.js` against
`https://rpc.devnet.solieum.com/solana`, the upgradeable loader, in the same order the Studio
uses — create the buffer and `InitializeBuffer`, 15 `Write` instructions of 850 bytes for the
12,080-byte `.so`, then `DeployWithMaxDataLen`. That worked: the program account comes out
owned by `BPFLoaderUpgradeab1e11111111111111111111111` and executable, and the five
transactions in `test-results.json` run against it.

The follow-up `Close` on the buffer account is refused at admission:

```
Program BPFLoaderUpgradeab1e11111111111111111111111 invoke [1]
Program BPFLoaderUpgradeab1e11111111111111111111111 failed: invalid account data for instruction
```

`DeployWithMaxDataLen` appears to drain the buffer already, so the account is empty by the
time `Close` looks at it. Nothing on the page says the buffer is consumed by the deploy; a
deploy script that closes the buffer to get its rent back will fail there. The refusal is
free and leaves no signature, and treating it as non-fatal is all it takes.

Two smaller things on the same path:

- `DeployWithMaxDataLen` expects the `Rent` and `Clock` sysvar accounts and the upgrade
  authority as a signer, and the program account must already exist (created in the same
  transaction as the deploy instruction works). This is only in the SDK source, not in the
  Studio guide.
- Rent is not collected on this chain (the explorer says so), yet the loader still requires
  the programdata account to be funded for the rent-exempt minimum, so the deployer needs a
  few tenths of SEU in the wallet before deploying.

## What worked well

- The testnet faucet sent 0.1 SOL immediately, no captcha; the devnet faucet's 10 SEU arrived
  the same way.
- The failing-transaction behaviour is as advertised: the node executed the transfer at
  admission and refused it with the System Program's own error and logs, with the payer
  balance unchanged before and after (no fee, no on-chain signature).
- The Studio compile result is honest and fast: USVE found exactly the planted issues in the
  vulnerable samples, and after the fix it reported 0 findings for the changed file.
- The testnet explorer's transaction page is more useful than most: it shows the parsed
  Solana-shape transaction, the sequencer receipt with a verified signature, and the exact
  Solana devnet transaction that committed the block's state root, with Solana Explorer and
  Solscan links.
