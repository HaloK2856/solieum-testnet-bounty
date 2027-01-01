// Solieum public testnet (chain 6666) transfer demo — task 1 of the bounty.
//
// Sends three real SOL transfers with @solana/web3.js, reads each result back
// from the chain with getSignatureStatuses and getBalance, then sends one
// transaction that is bound to fail and prints the error Solieum returns at
// submit (a refused transaction gets no signature and pays no fee).
//
// Solieum testnet notes:
//   - getTransaction and getBlock are not served on this endpoint; read a
//     result back with getSignatureStatuses / getBalance.
//   - Use the "processed" commitment for the Connection and take the blockhash
//     with getLatestBlockhash("processed").
//   - Do not use connection.sendTransaction(tx, [payer]): it asks for a
//     "finalized" blockhash, which can already be expired on older nodes.
//     Sign locally and submit with sendRawTransaction.
//   - confirmation is polled over HTTP; confirmTransaction needs a websocket.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  SystemProgram,
  Transaction,
} from "@solana/web3.js";

const here = dirname(fileURLToPath(import.meta.url));
const RPC_URL = process.env.SOLIEUM_RPC ?? "https://rpc.testnet.solieum.com/solana";
const EXPLORER = "https://explorer.testnet.solieum.com";
const EXPECTED_GENESIS = "5dPpzdE9tzTKZRXRkLEWezYDbchXdkd15bG2oCxTXH2U";
const RECIPIENT_AMOUNT = Number(process.env.TRANSFER_LAMPORTS ?? 2_000_000);
const TRANSFER_COUNT = 3;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function loadPayer() {
  const raw = process.env.PAYER_KEYPAIR
    ? JSON.parse(process.env.PAYER_KEYPAIR)
    : JSON.parse(readFileSync(join(here, "payer.json"), "utf8"));
  return Keypair.fromSecretKey(Uint8Array.from(raw));
}

async function waitForSignature(connection, signature, timeoutMs = 60_000) {
  const started = Date.now();
  let last = null;
  for (;;) {
    const response = await connection.getSignatureStatuses([signature]);
    const status = response?.value?.[0] ?? null;
    if (status) {
      last = status;
      if (status.err) {
        throw new Error(`transaction ${signature} failed: ${JSON.stringify(status.err)}`);
      }
      if (status.confirmationStatus === "confirmed" || status.confirmationStatus === "finalized") {
        return status;
      }
    }
    if (Date.now() - started > timeoutMs) {
      throw new Error(`timed out waiting for ${signature} (last status: ${JSON.stringify(last)})`);
    }
    await sleep(500);
  }
}

async function sendAndConfirm(connection, payer, addInstructions) {
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("processed");
  const tx = new Transaction({ feePayer: payer.publicKey, blockhash, lastValidBlockHeight });
  addInstructions(tx);
  tx.sign(payer);
  const sentAt = new Date().toISOString();
  const signature = await connection.sendRawTransaction(tx.serialize());
  const status = await waitForSignature(connection, signature);
  return { signature, status, sentAt, confirmedAt: new Date().toISOString() };
}

async function main() {
  const connection = new Connection(RPC_URL, "processed");
  const payer = loadPayer();
  const genesis = await connection.getGenesisHash();
  if (genesis !== EXPECTED_GENESIS) {
    throw new Error(`unexpected genesis hash ${genesis}`);
  }

  const startBalance = await connection.getBalance(payer.publicKey, "processed");
  console.log(`RPC:      ${RPC_URL}`);
  console.log(`Payer:    ${payer.publicKey.toBase58()}`);
  console.log(`Balance:  ${startBalance} lamports (${startBalance / LAMPORTS_PER_SOL} SOL)`);
  console.log(`Genesis:  ${genesis}`);

  const results = {
    network: "solieum-testnet-delta",
    chainId: 6666,
    rpc: RPC_URL,
    explorer: EXPLORER,
    genesisHash: genesis,
    startedAt: new Date().toISOString(),
    payer: payer.publicKey.toBase58(),
    startBalanceLamports: startBalance,
    transfers: [],
    failure: null,
    endingBalanceLamports: null,
  };

  for (let index = 1; index <= TRANSFER_COUNT; index++) {
    const recipient = Keypair.generate();
    const before = await connection.getBalance(recipient.publicKey, "processed");
    const { signature, status, sentAt, confirmedAt } = await sendAndConfirm(connection, payer, (tx) => {
      tx.add(
        SystemProgram.transfer({
          fromPubkey: payer.publicKey,
          toPubkey: recipient.publicKey,
          lamports: RECIPIENT_AMOUNT,
        }),
      );
    });
    const recipientAfter = await connection.getBalance(recipient.publicKey, "processed");
    const payerAfter = await connection.getBalance(payer.publicKey, "processed");
    const record = {
      index,
      signature,
      explorerUrl: `${EXPLORER}/tx/${signature}`,
      recipient: recipient.publicKey.toBase58(),
      amountLamports: RECIPIENT_AMOUNT,
      sentAt,
      confirmedAt,
      confirmationStatus: status.confirmationStatus,
      slot: status.slot ?? null,
      recipientBalanceBefore: before,
      recipientBalanceAfter: recipientAfter,
      payerBalanceAfter: payerAfter,
    };
    results.transfers.push(record);
    console.log(
      `#${index} ${signature} — ${status.confirmationStatus}, slot ${status.slot ?? "?"}, recipient balance ${recipientAfter} lamports`,
    );
    console.log(`   ${record.explorerUrl}`);
  }

  // A transfer larger than the payer's whole balance: the runtime rejects it
  // with "insufficient lamports" and Solieum refuses it at submit.
  const balanceBeforeFailure = await connection.getBalance(payer.publicKey, "processed");
  const impossible = balanceBeforeFailure + 1_000_000_000;
  const failRecipient = Keypair.generate();
  let failure;
  try {
    const { signature } = await sendAndConfirm(connection, payer, (tx) => {
      tx.add(
        SystemProgram.transfer({
          fromPubkey: payer.publicKey,
          toPubkey: failRecipient.publicKey,
          lamports: impossible,
        }),
      );
    });
    failure = { refused: false, signature, note: "transaction unexpectedly succeeded" };
  } catch (error) {
    const detail = {
      message: error?.message ?? String(error),
      name: error?.name ?? null,
      code: error?.code ?? null,
      logs: error?.logs ?? error?.transactionLogs ?? null,
      fields: Object.getOwnPropertyNames(error ?? {}),
    };
    failure = {
      refused: true,
      tried: {
        from: payer.publicKey.toBase58(),
        to: failRecipient.publicKey.toBase58(),
        lamports: impossible,
        payerBalance: balanceBeforeFailure,
      },
      at: new Date().toISOString(),
      error: detail,
    };
    console.log("Failing transaction refused at submit:");
    console.log(JSON.stringify(detail, null, 2));
  }
  const balanceAfterFailure = await connection.getBalance(payer.publicKey, "processed");
  failure.payerBalanceBefore = balanceBeforeFailure;
  failure.payerBalanceAfter = balanceAfterFailure;
  failure.feeCharged = balanceBeforeFailure - balanceAfterFailure;
  results.failure = failure;
  results.endingBalanceLamports = balanceAfterFailure;
  results.finishedAt = new Date().toISOString();
  console.log(
    `Payer balance before the refused transaction: ${balanceBeforeFailure}; after: ${balanceAfterFailure}; charged: ${balanceBeforeFailure - balanceAfterFailure} lamports`,
  );

  writeFileSync(join(here, "results.json"), `${JSON.stringify(results, null, 2)}\n`);
  console.log("Wrote results.json");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
