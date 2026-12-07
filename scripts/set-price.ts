/**
 * Operator tool for the SOL-DEMO market:  pnpm set-price 146.90 [marketIndex=1]
 * Signs with the oracle key: the keeper key after `pnpm handover-oracle`, otherwise the admin wallet.
 */
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { usd } from "@cluesol/risk";
import { clientFor, loadKeypair } from "./env";
const [price, index = "1"] = process.argv.slice(2);
if (!price) throw new Error("usage: pnpm set-price <usd> [marketIndex]");
const keeperPath = `${homedir()}/.config/solana/cluesol-keeper.json`;
const signer = loadKeypair(process.env.ORACLE_KEYPAIR ?? (existsSync(keeperPath) ? keeperPath : undefined));
const sig = await clientFor(signer).updatePrice(Number(index), usd(Number(price)));
console.log(`market ${index} price → $${price}: ${sig}`);
process.exit(0);
