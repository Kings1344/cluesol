import { AnchorProvider, Wallet } from "@coral-xyz/anchor";
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { CluesolClient } from "@cluesol/sdk";

export function loadKeypair(path?: string): Keypair {
  const p = (path ?? process.env.ANCHOR_WALLET ?? "~/.config/solana/id.json").replace(/^~/, homedir());
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(p, "utf8"))));
}

export function rpcUrl(): string {
  return process.env.ANCHOR_PROVIDER_URL ?? process.env.RPC_URL ?? "https://api.devnet.solana.com";
}

export function clientFor(kp: Keypair): CluesolClient {
  const conn = new Connection(rpcUrl(), "confirmed");
  const provider = new AnchorProvider(conn, new Wallet(kp), { commitment: "confirmed" });
  const pid = process.env.NEXT_PUBLIC_CLUESOL_PROGRAM_ID;
  return new CluesolClient(provider, pid ? new PublicKey(pid) : undefined);
}

export const fmtUsd = (x: bigint) => `$${(Number(x) / 1e6).toFixed(2)}`;
