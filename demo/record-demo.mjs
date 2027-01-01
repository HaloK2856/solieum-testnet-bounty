// Records the two-minute demo walkthrough of this submission.
// Runs headless Chromium on GitHub Actions and writes demo/solieum-demo.webm.
// The walkthrough: repo home -> README Task 1 -> BuilderLog source ->
// program-info -> the program on explorer.solieum.com -> the Init test
// transaction and the state account -> fixed sample -> friction report.

import { chromium } from "playwright";
import { mkdirSync, readdirSync, renameSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const REPO = "https://github.com/HaloK2856/solieum-testnet-bounty";
const BLOB = `${REPO}/blob/main`;
const PROGRAM_URL =
  "https://explorer.solieum.com/address/9CGdMW3WvjFWJ8fuHSTxPhACP8NjaAnLEH6NoVJBZLUh";
const INIT_TX_URL =
  "https://explorer.solieum.com/tx/3Gt5ZsqH3D535q45mDxnBLv69wm18DjCS2doH1A6dvofz5KXEaF9G3ftzSEdVNJYvt6ruXEvrw7PiAEiU2hfLC72";
const STATE_URL = "https://explorer.solieum.com/address/BmqZtR7RetaALkfVp3Mu4ZQoKBrCJWTXZnHtciiZDPc2";
const TMP_DIR = join(here, "video-tmp");

mkdirSync(TMP_DIR, { recursive: true });
for (const f of readdirSync(TMP_DIR)) rmSync(join(TMP_DIR, f));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const started = Date.now();
const mark = (s) => console.log(`[${((Date.now() - started) / 1000).toFixed(1)}s] ${s}`);

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir: TMP_DIR, size: { width: 1280, height: 720 } },
});
const page = await context.newPage();

async function scrollBy(px, steps = 8) {
  for (let i = 0; i < steps; i++) {
    await page.mouse.wheel(0, Math.round(px / steps));
    await sleep(110);
  }
}

async function scrollToText(text, settle = 4500) {
  const loc = page.getByText(text, { exact: false }).first();
  try {
    await loc.scrollIntoViewIfNeeded({ timeout: 6000 });
  } catch {
    mark(`(text not found: ${text})`);
  }
  await sleep(settle);
}

async function open(url, settle) {
  mark(url);
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await sleep(settle);
}

// 1) repository home
await open(REPO, 7000);
await scrollBy(620, 8);
await sleep(3500);

// 2) README — task 1: the transfers, then the refused transaction
await open(`${BLOB}/README.md`, 5000);
await scrollToText("Task 1 — testnet transfers", 5000);
await scrollToText("The recorded run", 6000);
await scrollToText("deliberately failing transaction", 7000);

// 3) the CradleScript contract source
await open(`${BLOB}/contract/builder_log.cradle`, 5500);
await scrollBy(420, 6);
await sleep(2500);

// 4) program-info: address and test transactions
await open(`${BLOB}/contract/program-info.md`, 5000);
await scrollToText("Test transactions", 4500);

// 5) the program on the Solieum explorer: executable, deploy + 5 test transactions
await open(PROGRAM_URL, 6500);
await scrollToText("EXECUTABLE", 5000);
await scrollToText("Transactions (6)", 5500);
await scrollToText("GM3QucXU", 5000);

// 5b) the Init test transaction and the state account it created
await open(INIT_TX_URL, 6500);
await scrollToText("Success", 5500);
await scrollBy(520, 7);
await sleep(3000);
await open(STATE_URL, 6000);
await scrollToText("Transactions", 5500);
await sleep(3000);

// 6) the fixed vulnerable sample
await open(`${BLOB}/fixed-sample/value_drain.fixed.cradle`, 5000);
await scrollBy(520, 8);
await sleep(2500);

// 7) the friction report
await open(`${BLOB}/friction-report.md`, 5000);
await scrollBy(900, 10);
await sleep(6000);
await scrollBy(900, 10);
await sleep(5000);

mark("closing context");
await context.close();
await browser.close();

const files = readdirSync(TMP_DIR).filter((f) => f.endsWith(".webm"));
if (files.length !== 1) throw new Error(`expected one recording, found ${files.length}`);
renameSync(join(TMP_DIR, files[0]), join(here, "solieum-demo.webm"));
rmSync(TMP_DIR, { recursive: true, force: true });
console.log(`wrote demo/solieum-demo.webm after ${((Date.now() - started) / 1000).toFixed(0)}s`);
