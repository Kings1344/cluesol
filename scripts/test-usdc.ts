/**
 * Devnet test-USDC helper (6 decimals, mint authority = your admin key).
 * Clearly a TEST token, used instead of Circle's faucet so the demo is self-contained.
 *
 *   pnpm test-usdc                      # create mint (once) and mint 10,000 to admin
 *   pnpm test-usdc <WALLET_ADDRESS> 1000  # send 1,000 test USDC + 0.3 SOL for fees to a wallet (e.g. Phantom)
 */
import { Connection, LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import { createMint, getOrCreateAssociatedTokenAccount, mintTo } from "@solana/spl-token";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { loadKeypair, rpcUrl } from "./env";

const admin = loadKeypair();
const conn = new Connection(rpcUrl(), "confirmed");
const FILE = ".cluesol-mint";

let mint: PublicKey;
if (existsSync(FILE)) {
  mint = new PublicKey(readFileSync(FILE, "utf8").trim());
} else {
  mint = await createMint(conn, admin, admin.publicKey, null, 6);
  writeFileSync(FILE, mint.toBase58());
  console.log(`created test USDC mint ${mint.toBase58()}`);
}
const to = process.argv[2] ? new PublicKey(process.argv[2]) : admin.publicKey;
const amount = Number(process.argv[3] ?? 10_000);
const ata = await getOrCreateAssociatedTokenAccount(conn, admin, mint, to);
await mintTo(conn, admin, mint, ata.address, admin, BigInt(Math.round(amount * 1e6)));
console.log(`minted ${amount} test USDC to ${to.toBase58()}`);
if (process.argv[2] && !to.equals(admin.publicKey)) {
  const tx = new Transaction().add(SystemProgram.transfer({ fromPubkey: admin.publicKey, toPubkey: to, lamports: 0.3 * LAMPORTS_PER_SOL }));
  await sendAndConfirmTransaction(conn, tx, [admin]);
  console.log(`sent 0.3 devnet SOL for fees`);
}
process.exit(0);
