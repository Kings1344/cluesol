/**
 * Moves price-posting duty for both markets to a dedicated keeper key, so the
 * keeper can run unattended (GitHub Actions) without holding the admin key.
 *
 *   pnpm handover-oracle
 *
 * - Creates ~/.config/solana/cluesol-keeper.json once (reused afterwards).
 * - Sends it 1 devnet SOL from the admin wallet for transaction fees.
 * - Calls the existing admin instruction `set_market_status` on each market,
 *   keeping its active flag and setting `oracle_authority` to the keeper key.
 *
 * The keeper key can only post prices. It cannot pause the protocol, change
 * markets, move the house pool or touch user funds.
 */
import { Keypair, LAMPORTS_PER_SOL, SystemProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname } from "node:path";
import { configPda, marketPda } from "@cluesol/sdk";
import { clientFor, loadKeypair } from "./env";

const KEEPER_PATH = `${homedir()}/.config/solana/cluesol-keeper.json`;

const admin = loadKeypair();
let keeper: Keypair;
if (existsSync(KEEPER_PATH)) {
  keeper = loadKeypair(KEEPER_PATH);
  console.log(`keeper key   ${keeper.publicKey.toBase58()} (existing)`);
} else {
  keeper = Keypair.generate();
  mkdirSync(dirname(KEEPER_PATH), { recursive: true });
  writeFileSync(KEEPER_PATH, JSON.stringify(Array.from(keeper.secretKey)), { mode: 0o600 });
  console.log(`keeper key   ${keeper.publicKey.toBase58()} (created ${KEEPER_PATH})`);
}

const c = clientFor(admin);
const conn = c.connection;
const bal = await conn.getBalance(keeper.publicKey);
if (bal < 0.5 * LAMPORTS_PER_SOL) {
  const tx = new Transaction().add(SystemProgram.transfer({ fromPubkey: admin.publicKey, toPubkey: keeper.publicKey, lamports: LAMPORTS_PER_SOL }));
  await sendAndConfirmTransaction(conn, tx, [admin]);
  console.log("funded keeper with 1 devnet SOL for fees");
} else {
  console.log(`keeper balance ${(bal / LAMPORTS_PER_SOL).toFixed(3)} SOL, no top-up needed`);
}

for (const m of await c.fetchMarkets()) {
  if (m.oracleAuthority.equals(keeper.publicKey)) {
    console.log(`${m.symbol}: already posted by the keeper`);
    continue;
  }
  const sig = await c.program.methods
    .setMarketStatus(m.active, keeper.publicKey)
    .accountsPartial({ admin: admin.publicKey, config: configPda(c.programId), market: marketPda(c.programId, m.index) })
    .rpc();
  console.log(`${m.symbol}: oracle authority -> keeper (${sig})`);
}
process.exit(0);
