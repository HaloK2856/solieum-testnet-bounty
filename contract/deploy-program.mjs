// Deploys the compiled BuilderLog SBF program to Solieum devnet (chain 1111)
// with the same upgradeable BPF loader Cradle Studio uses, then closes the
// buffer and records every signature.
//
// The deployer is the testnet faucet wallet in transfer-script/payer.json,
// funded with test SEU from https://faucet.solieum.com/ (devnet, chain 1111).
// The program address is derived from that wallet so it is the same on every
// re-run: BPFLoaderUpgradeable program account + programdata PDA.
//
// Loader instructions used (bincode of UpgradeableLoaderInstruction):
//   0 InitializeBuffer
//   1 Write { offset: u32, bytes: Vec<u8> }          -> 4B tag + 4B offset + 8B len + bytes
//   2 DeployWithMaxDataLen { max_data_len: usize }   -> 4B tag + 8B max
//   5 Close

import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  SYSVAR_CLOCK_PUBKEY,
  SYSVAR_RENT_PUBKEY,
  Transaction,
  TransactionInstruction,
} from "@solana/web3.js";

const here = dirname(fileURLToPath(import.meta.url));
const RPC_URL = process.env.SOLIEUM_RPC ?? "https://rpc.devnet.solieum.com/solana";
const EXPLORER = "https://explorer.solieum.com";
const EXPECTED_GENESIS = "BDzruKdjEn6zXAvChXmVqfmm9qcKX73kj1mmsecRQmh8";
const LOADER = new PublicKey("BPFLoaderUpgradeab1e11111111111111111111111");
const CHUNK = 850;
const BUFFER_META = 37;
const PROGRAMDATA_META = 45;
const PROGRAM_SIZE = 36;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function payerKeypair() {
  const raw = JSON.parse(readFileSync(join(here, "..", "transfer-script", "payer.json"), "utf8"));
  return Keypair.fromSecretKey(Uint8Array.from(raw));
}

function programKeypair(payer) {
  const seed = createHash("sha256")
    .update(Buffer.concat([Buffer.from("solieum-builderlog-program-v1"), Buffer.from(payer.secretKey)]))
    .digest();
  return Keypair.fromSeed(seed);
}

async function waitForSignature(connection, signature, timeoutMs = 90_000) {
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
  return { signature, status };
}

function initializeBufferIx(buffer, authority) {
  return new TransactionInstruction({
    programId: LOADER,
    keys: [
      { pubkey: buffer, isSigner: false, isWritable: true },
      { pubkey: authority, isSigner: false, isWritable: false },
    ],
    data: Buffer.from([0, 0, 0, 0]),
  });
}

function writeIx(buffer, authority, offset, bytes) {
  const data = Buffer.alloc(16 + bytes.length);
  data.writeUInt32LE(1, 0);
  data.writeUInt32LE(offset, 4);
  data.writeBigUInt64LE(BigInt(bytes.length), 8);
  bytes.copy(data, 16);
  return new TransactionInstruction({
    programId: LOADER,
    keys: [
      { pubkey: buffer, isSigner: false, isWritable: true },
      { pubkey: authority, isSigner: true, isWritable: false },
    ],
    data,
  });
}

function deployIx(payer, program, programdata, buffer, authority, maxDataLen) {
  const data = Buffer.alloc(12);
  data.writeUInt32LE(2, 0);
  data.writeBigUInt64LE(BigInt(maxDataLen), 4);
  return new TransactionInstruction({
    programId: LOADER,
    keys: [
      { pubkey: payer, isSigner: true, isWritable: true },
      { pubkey: programdata, isSigner: false, isWritable: true },
      { pubkey: program, isSigner: false, isWritable: true },
      { pubkey: buffer, isSigner: false, isWritable: true },
      { pubkey: SYSVAR_RENT_PUBKEY, isSigner: false, isWritable: false },
      { pubkey: SYSVAR_CLOCK_PUBKEY, isSigner: false, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
      { pubkey: authority, isSigner: true, isWritable: false },
    ],
    data,
  });
}

function closeIx(buffer, recipient, authority) {
  return new TransactionInstruction({
    programId: LOADER,
    keys: [
      { pubkey: buffer, isSigner: false, isWritable: true },
      { pubkey: recipient, isSigner: false, isWritable: true },
      { pubkey: authority, isSigner: true, isWritable: false },
    ],
    data: Buffer.from([5, 0, 0, 0]),
  });
}

async function main() {
  const connection = new Connection(RPC_URL, "processed");
  const payer = payerKeypair();
  const program = programKeypair(payer);
  const genesis = await connection.getGenesisHash();
  if (genesis !== EXPECTED_GENESIS) throw new Error(`unexpected genesis hash ${genesis}`);

  const elf = readFileSync(join(here, "build", "out", "builder_log.so"));
  const [programdata] = PublicKey.findProgramAddressSync([program.publicKey.toBuffer()], LOADER);
  const rentBuffer = await connection.getMinimumBalanceForRentExemption(BUFFER_META + elf.length);
  const rentProgramdata = await connection.getMinimumBalanceForRentExemption(PROGRAMDATA_META + elf.length);
  const rentProgram = await connection.getMinimumBalanceForRentExemption(PROGRAM_SIZE);
  const balance = await connection.getBalance(payer.publicKey, "processed");

  console.log(`RPC: ${RPC_URL}`);
  console.log(`Deployer: ${payer.publicKey.toBase58()} — ${balance} lamports`);
  console.log(`Program: ${program.publicKey.toBase58()}`);
  console.log(`ProgramData: ${programdata.toBase58()}`);
  console.log(`ELF: ${elf.length} bytes; rent buffer ${rentBuffer}, programdata ${rentProgramdata}, program ${rentProgram}`);

  const results = {
    network: "solieum-devnet",
    chainId: 1111,
    rpc: RPC_URL,
    explorer: EXPLORER,
    genesisHash: genesis,
    deployer: payer.publicKey.toBase58(),
    program: program.publicKey.toBase58(),
    programData: programdata.toBase58(),
    programUrl: `${EXPLORER}/address/${program.publicKey.toBase58()}`,
    elfBytes: elf.length,
    elfSha256: createHash("sha256").update(elf).digest("hex"),
    transactions: [],
    startedAt: new Date().toISOString(),
  };

  const existing = await connection.getAccountInfo(program.publicKey, "processed");
  if (existing?.executable) {
    console.log("Program is already deployed and executable; nothing to do.");
    results.alreadyDeployed = true;
  } else {
    const needed = rentBuffer + rentProgramdata + rentProgram + 5_000_000;
    if (balance < needed) {
      throw new Error(
        `deployer needs test SEU: fund ${payer.publicKey.toBase58()} at https://faucet.solieum.com/ (devnet)`,
      );
    }

    const record = (kind, sent) => {
      const url = `${EXPLORER}/tx/${sent.signature}`;
      results.transactions.push({
        kind,
        signature: sent.signature,
        explorerUrl: url,
        slot: sent.status.slot ?? null,
        confirmationStatus: sent.status.confirmationStatus,
      });
      console.log(`${kind}: ${sent.signature} — slot ${sent.status.slot ?? "?"}`);
      console.log(`   ${url}`);
    };

    // 1. Buffer account + InitializeBuffer.
    const buffer = Keypair.generate();
    const createBuffer = await send(
      connection,
      payer,
      (tx) => {
        tx.add(
          SystemProgram.createAccount({
            fromPubkey: payer.publicKey,
            newAccountPubkey: buffer.publicKey,
            lamports: rentBuffer,
            space: BUFFER_META + elf.length,
            programId: LOADER,
          }),
          initializeBufferIx(buffer.publicKey, payer.publicKey),
        );
      },
      [buffer],
    );
    record("createBuffer", createBuffer);
    console.log(`   buffer: ${buffer.publicKey.toBase58()}`);

    // 2. Write the ELF in chunks.
    let offset = 0;
    let index = 0;
    while (offset < elf.length) {
      const end = Math.min(offset + CHUNK, elf.length);
      const bytes = elf.subarray(offset, end);
      const sent = await send(connection, payer, (tx) => {
        tx.add(writeIx(buffer.publicKey, payer.publicKey, offset, bytes));
      });
      index += 1;
      record(`write ${index} (${offset}..${end})`, sent);
      offset = end;
    }

    // 3. Create the program account and deploy in one transaction.
    const deploy = await send(
      connection,
      payer,
      (tx) => {
        tx.add(
          SystemProgram.createAccount({
            fromPubkey: payer.publicKey,
            newAccountPubkey: program.publicKey,
            lamports: rentProgram,
            space: PROGRAM_SIZE,
            programId: LOADER,
          }),
          deployIx(
            payer.publicKey,
            program.publicKey,
            programdata,
            buffer.publicKey,
            payer.publicKey,
            elf.length,
          ),
        );
      },
      [program],
    );
    record("deploy", deploy);

    const info = await connection.getAccountInfo(program.publicKey, "processed");
    if (!info?.executable) throw new Error("program account is not executable after deploy");
    console.log(`   program executable: ${info.executable}, owner ${info.owner.toBase58()}`);

    // 4. Close the buffer and get its rent back. The deploy step already moves
    // the buffer's lamports out on this chain, so a failed close is not fatal.
    try {
      const close = await send(connection, payer, (tx) => {
        tx.add(closeIx(buffer.publicKey, payer.publicKey, payer.publicKey));
      });
      record("closeBuffer", close);
    } catch (error) {
      console.log(`buffer close skipped: ${error.message.split("\n")[0]}`);
    }
  }

  results.finishedAt = new Date().toISOString();
  const after = await connection.getAccountInfo(program.publicKey, "processed");
  results.executable = Boolean(after?.executable);
  results.owner = after?.owner?.toBase58() ?? null;
  results.balanceAfter = await connection.getBalance(payer.publicKey, "processed");

  writeFileSync(join(here, "program-id.txt"), `${program.publicKey.toBase58()}\n`);
  writeFileSync(join(here, "deploy-results.json"), `${JSON.stringify(results, null, 2)}\n`);
  console.log("Wrote contract/program-id.txt and contract/deploy-results.json");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
