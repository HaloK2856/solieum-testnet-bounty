// Sends real transactions to the deployed BuilderLog program on Solieum devnet
// (chain 1111) and reads the state back after each one.
//
// The payment wallet here is the testnet-only faucet demo wallet from
// transfer-script/payer.json; it is funded with test SEU from faucet.solieum.com.
// The program itself was deployed with contract/deploy-program.mjs from the same
// wallet, using the upgradeable BPF loader.
//
// Instructions (from the generated program in contract/build/src/lib.rs):
//   accounts: [0] caller (signer), [1] state account (writable)
//   data:     0 = Init, 1 + u64 LE = checkIn(note), 2 = reset

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
} from "@solana/web3.js";

const here = dirname(fileURLToPath(import.meta.url));
const RPC_URL = process.env.SOLIEUM_RPC ?? "https://rpc.devnet.solieum.com/solana";
const EXPLORER = "https://explorer.solieum.com";
const EXPECTED_GENESIS = "BDzruKdjEn6zXAvChXmVqfmm9qcKX73kj1mmsecRQmh8";
const STATE_SIZE = 73;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function programId() {
  const fromEnv = process.env.PROGRAM_ID;
  if (fromEnv) return new PublicKey(fromEnv.trim());
  const path = join(here, "program-id.txt");
  const text = readFileSync(path, "utf8").trim().split(/\s+/)[0];
  return new PublicKey(text);
}

function payerKeypair() {
  const raw = JSON.parse(readFileSync(join(here, "..", "transfer-script", "payer.json"), "utf8"));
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
      if (status.err) throw new Error(`transaction ${signature} failed: ${JSON.stringify(status.err)}`);
      if (status.confirmationStatus === "confirmed" || status.confirmationStatus === "finalized") return status;
    }
    if (Date.now() - started > timeoutMs) {
      throw new Error(`timed out waiting for ${signature} (last status: ${JSON.stringify(last)})`);
    }
    await sleep(400);
  }
}

async function send(connection, payer, build, extraSigners = []) {
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("processed");
  const tx = new Transaction({ feePayer: payer.publicKey, blockhash, lastValidBlockHeight });
  build(tx);
  tx.sign(payer, ...extraSigners);
  const signature = await connection.sendRawTransaction(tx.serialize());
  const status = await waitForSignature(connection, signature);
  return { signature, status, at: new Date().toISOString() };
}

function decodeState(data) {
  if (data.length !== STATE_SIZE) throw new Error(`state account is ${data.length} bytes, expected ${STATE_SIZE}`);
  return {
    owner: new PublicKey(data.subarray(0, 32)).toBase58(),
    total: data.readBigUInt64LE(32).toString(),
    last: new PublicKey(data.subarray(40, 72)).toBase58(),
    initialized: data[72] === 1,
  };
}

async function readState(connection, state) {
  const info = await connection.getAccountInfo(state.publicKey, "processed");
  if (!info) throw new Error("state account not found");
  return { lamports: info.lamports, owner: info.owner.toBase58(), ...decodeState(info.data) };
}

async function main() {
  const connection = new Connection(RPC_URL, "processed");
  const payer = payerKeypair();
  const program = programId();
  const genesis = await connection.getGenesisHash();
  if (genesis !== EXPECTED_GENESIS) throw new Error(`unexpected genesis hash ${genesis}`);
  const programInfo = await connection.getAccountInfo(program, "processed");
  if (!programInfo || !programInfo.executable) throw new Error(`${program.toBase58()} is not an executable program`);

  const balance = await connection.getBalance(payer.publicKey, "processed");
  const rent = await connection.getMinimumBalanceForRentExemption(STATE_SIZE);
  console.log(`RPC: ${RPC_URL}`);
  console.log(`Program: ${program.toBase58()} (executable, ${programInfo.data.length} bytes)`);
  console.log(`Payer: ${payer.publicKey.toBase58()} — ${balance} lamports; state rent ${rent} lamports`);
  if (balance < rent + 1_000_000) {
    throw new Error(`payer needs test SEU: fund ${payer.publicKey.toBase58()} at https://faucet.solieum.com/`);
  }

  const state = Keypair.generate();
  const results = {
    network: "solieum-devnet",
    chainId: 1111,
    rpc: RPC_URL,
    explorer: EXPLORER,
    genesisHash: genesis,
    program: program.toBase58(),
    stateAccount: state.publicKey.toBase58(),
    stateRentLamports: rent,
    payer: payer.publicKey.toBase58(),
    transactions: [],
    startedAt: new Date().toISOString(),
  };

  const record = async (kind, sent, detail) => {
    const explorerUrl = `${EXPLORER}/tx/${sent.signature}`;
    const entry = {
      kind,
      signature: sent.signature,
      explorerUrl,
      slot: sent.status.slot ?? null,
      confirmationStatus: sent.status.confirmationStatus,
      sentAt: sent.at,
      detail,
    };
    results.transactions.push(entry);
    console.log(`${kind}: ${sent.signature} — ${sent.status.confirmationStatus}, slot ${sent.status.slot ?? "?"}`);
    console.log(`   ${explorerUrl}`);
  };

  // 1. Create the state account and run Init in the same transaction.
  const initData = Buffer.from([0]);
  const init = await send(connection, payer, (tx) => {
    tx.add(
      SystemProgram.createAccount({
        fromPubkey: payer.publicKey,
        newAccountPubkey: state.publicKey,
        lamports: rent,
        space: STATE_SIZE,
        programId: program,
      }),
      new TransactionInstruction({
        programId: program,
        keys: [
          { pubkey: payer.publicKey, isSigner: true, isWritable: true },
          { pubkey: state.publicKey, isSigner: false, isWritable: true },
        ],
        data: initData,
      }),
    );
  }, [state]);
  const afterInit = await readState(connection, state);
  await record("init", init, afterInit);
  console.log(`   state after init: ${JSON.stringify(afterInit)}`);

  // 2-4. Three check-ins.
  for (const note of [101n, 202n, 303n]) {
    const data = Buffer.alloc(9);
    data[0] = 1;
    data.writeBigUInt64LE(note, 1);
    const sent = await send(connection, payer, (tx) => {
      tx.add(
        new TransactionInstruction({
          programId: program,
          keys: [
            { pubkey: payer.publicKey, isSigner: true, isWritable: true },
            { pubkey: state.publicKey, isSigner: false, isWritable: true },
          ],
          data,
        }),
      );
    });
    const after = await readState(connection, state);
    if (after.total !== (BigInt(note === 101n ? 1 : note === 202n ? 2 : 3)).toString()) {
      throw new Error(`unexpected total after checkIn(${note}): ${JSON.stringify(after)}`);
    }
    await record(`checkIn(${note})`, sent, after);
    console.log(`   state after checkIn: total ${after.total}, last ${after.last}`);
  }

  // 5. Owner-only reset (the payer ran Init, so it is the owner of this state account).
  const sentReset = await send(connection, payer, (tx) => {
    tx.add(
      new TransactionInstruction({
        programId: program,
        keys: [
          { pubkey: payer.publicKey, isSigner: true, isWritable: true },
          { pubkey: state.publicKey, isSigner: false, isWritable: true },
        ],
        data: Buffer.from([2]),
      }),
    );
  });
  const afterReset = await readState(connection, state);
  if (afterReset.total !== "0") throw new Error(`reset left total=${afterReset.total}`);
  await record("reset", sentReset, afterReset);
  console.log(`   state after reset: total ${afterReset.total}`);

  results.finishedAt = new Date().toISOString();
  results.stateAccountUrl = `${EXPLORER}/address/${state.publicKey.toBase58()}`;
  results.programUrl = `${EXPLORER}/address/${program.toBase58()}`;
  writeFileSync(join(here, "test-results.json"), `${JSON.stringify(results, null, 2)}\n`);
  console.log("Wrote contract/test-results.json");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
