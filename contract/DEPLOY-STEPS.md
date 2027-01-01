# Deploy in Cradle Studio from your wallet (iPhone)

These are the steps that need your wallet. Use **Phantom** (or Backpack/Solflare) — the
Studio only sees wallets that are injected into the page, so it has to be opened inside the
wallet app's own browser.

1. **Fund your wallet with test SEU.**
   - Copy your wallet address.
   - Open <https://faucet.solieum.com/> and paste the address under **Get test SEU**.
   - Tap **Get 10 SEU** (10 test SEU per wallet per day; that is plenty).

2. **Open Cradle Studio inside Phantom.**
   - Phantom → **Discover / Browse** → `https://cradle.solvelang.com/`
   - Pick **◆ L2 · devnet — Solieum · SVM L2**.

3. **Add the contract file.**
   - Open the **File explorer** panel → **+ FILE** → name it `builder_log.cradle`.
   - Open the raw file in another tab, copy all of it, and paste it into the editor:
     <https://raw.githubusercontent.com/HaloK2856/solieum-testnet-bounty/main/contract/builder_log.cradle>

4. **Compile it.**
   - Open the **Compiler** panel (⚙) and tap **▶ Compile builder_log.cradle (→ Solana)**.
   - Wait for **✓ security gate passed (0 advisory)**.

5. **Download the built program (.so).**
   - Open the file page and tap the download button:
     <https://github.com/HaloK2856/solieum-testnet-bounty/blob/main/contract/build/out/builder_log.so>
   - (Direct raw link: <https://raw.githubusercontent.com/HaloK2856/solieum-testnet-bounty/main/contract/build/out/builder_log.so>)
   - The file is `builder_log.so` (about 12 KB). It should be saved to Files → Downloads.
   - If the link opens as text, use the browser's Share → Save to Files.

6. **Put the .so into the Studio.**
   - Back in Studio → Compiler panel → under **◆ Solieum — build & deploy SVM L2 · devnet 1111**,
     tap **Built program** and choose the downloaded `builder_log.so`.

7. **Deploy.**
   - Leave the cluster on **◆ Solieum Devnet (1111) — test**.
   - Tap **🚀 Build & put on Solieum**.
   - The Studio shows: `approve in Phantom: fund the deployer with ~0.x (rent for the program + N fees; the rest comes back)`.
   - Approve it in Phantom and keep the browser open. The Studio sends the deploy
     transactions with temporary fee payers and hands the upgrade authority to your wallet.
   - When it finishes it shows **✓ live on Solieum (chain 1111) · Program Id `<ADDRESS>`**.
   - Copy that Program Id and send it back in the chat. Do **not** post the Program ID
     textarea secret key (the keypair in "🆔 Program ID (advanced)") — only the address.

That is the only wallet step. After you send me the Program Id, the repo's test workflow
sends the `Init`, three `checkIn` and `reset` transactions on chain 1111 and records the
signatures and links.
