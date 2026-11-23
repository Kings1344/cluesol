import { PublicKey } from "@solana/web3.js";

export const SEEDS = {
  config: Buffer.from("config"),
  vault: Buffer.from("vault"),
  market: Buffer.from("market"),
  profile: Buffer.from("profile"),
  position: Buffer.from("position"),
} as const;

/** Circle's devnet USDC (faucet: https://faucet.circle.com). */
export const DEVNET_USDC_MINT = new PublicKey("4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU");

export const MARKET_INDEX = {
  SOL_PERP: 0,
  SOL_DEMO: 1,
} as const;

export const CLOSE_REASONS = ["Manual close", "Stop-loss", "Take-profit", "Liquidation"] as const;
