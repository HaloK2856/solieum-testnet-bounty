# 只剩一步要你亲手做：用钱包把合约部署上去

我做不了这一步，因为它要用你自己的钱包（Phantom）点一次「批准」。全程大约 10 分钟，不花真钱，用的是测试币。

## 1. 装 Phantom 钱包

- App Store 搜 **Phantom** 装上，打开，按提示创建一个新钱包。
- 助记词（12 个英文单词）抄下来存好，**不要发给任何人**，包括我。
- 点钱包里的 **Receive / 接收**，复制你的钱包地址（一串字母加数字）。

## 2. 领测试币（免费的）

- 在浏览器打开 <https://faucet.solieum.com/>
- 把刚复制的钱包地址粘贴进去，点 **Get 10 SEU**。
- 这是测试币，不值钱，随便领。

## 3. 在 Phantom 里打开 Cradle Studio

- 回到 Phantom App，点底部的 **Discover / 浏览**。
- 地址栏输入 `cradle.solvelang.com` 打开。
- 一定要在 Phantom 里面打开，用 Safari 的话 Studio 找不到钱包。

## 4. 把合约文件放进去

- 页面上选 **◆ L2 · devnet — Solieum · SVM L2**。
- 在文件面板点 **+ FILE**，文件名填 `builder_log.cradle`。
- 打开这份文件，全选复制，粘贴到 Studio 编辑器里：
  <https://raw.githubusercontent.com/HaloK2856/solieum-testnet-bounty/main/contract/builder_log.cradle>

## 5. 编译

- 打开 **Compiler**（⚙）面板，点 **▶ Compile builder_log.cradle (→ Solana)**。
- 看到 **✓ security gate passed (0 advisory)** 就对了。

## 6. 用我打好的程序文件（因为 Studio 自带的编译坏了）

- 下载这个文件（约 12 KB，存到「文件」App 的下载里）：
  <https://raw.githubusercontent.com/HaloK2856/solieum-testnet-bounty/main/contract/build/out/builder_log.so>
- 回到 Studio 的 Compiler 面板，在 **◆ Solieum — build & deploy SVM L2 · devnet 1111** 下面，
  点 **Built program**，选中刚下载的 `builder_log.so`。

## 7. 部署

- Cluster 留在 **◆ Solieum Devnet (1111) — test**。
- 点 **🚀 Build & put on Solieum**。
- 会看到 `approve in Phantom: ...`，然后在 Phantom 弹窗里点批准。
- 等它跑完，页面会显示 **✓ live on Solieum (chain 1111) · Program Id `<一串地址>`**。
- 把这串 **Program Id** 发给我。**不要**发「Program ID (advanced)」输入框里的密钥。

发回来之后剩下的全交给我：4 笔合约测试交易、补全 README、录 2 分钟视频、提交比赛。
