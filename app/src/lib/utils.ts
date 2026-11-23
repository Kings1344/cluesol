import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export const fmtUsd = (micro: bigint | number, digits = 2) => {
  const v = Number(micro) / 1e6;
  const s = Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return `${v < 0 ? "-" : ""}$${s}`;
};
export const fmtSignedUsd = (micro: bigint | number) => (Number(micro) > 0 ? "+" : "") + fmtUsd(micro);
export const fmtPrice = (micro: bigint | number) => fmtUsd(micro, 2);
export const fmtSize = (base: bigint | number, digits = 3) => (Number(base) / 1e9).toFixed(digits);
export const fmtLev = (bps: bigint | number) => `${(Number(bps) / 10_000).toFixed(2)}x`;
export const shortKey = (k: string) => `${k.slice(0, 4)}…${k.slice(-4)}`;

export const fmtDuration = (secs: number) => {
  if (secs <= 0) return "0s";
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = Math.floor(secs % 60);
  return h ? `${h}h ${m}m` : m ? `${m}m ${s.toString().padStart(2, "0")}s` : `${s}s`;
};

/** Parses "150.25" into micro-USD without floating point error. */
export const parseUsd = (s: string): bigint => {
  const t = s.trim();
  if (!/^\d*\.?\d*$/.test(t) || t === "" || t === ".") return 0n;
  const [i, f = ""] = t.split(".");
  return BigInt(i || "0") * 1_000_000n + BigInt((f + "000000").slice(0, 6));
};
export const microToInput = (m: bigint) => (Number(m) / 1e6).toString();
