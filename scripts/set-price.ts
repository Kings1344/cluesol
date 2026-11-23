/** Operator tool for the SOL-DEMO market:  pnpm set-price 146.90 [marketIndex=1] */
import { usd } from "@cluesol/risk";
import { clientFor, loadKeypair } from "./env";
const [price, index = "1"] = process.argv.slice(2);
if (!price) throw new Error("usage: pnpm set-price <usd> [marketIndex]");
const sig = await clientFor(loadKeypair()).updatePrice(Number(index), usd(Number(price)));
console.log(`market ${index} price → $${price}: ${sig}`);
