/**
 * @coral-xyz/anchor ships CommonJS; Node's native ESM loader can't see some of its
 * named exports (e.g. BN). Import Anchor values from here so scripts work under tsx/Node ESM.
 */
import * as ns from "@coral-xyz/anchor";
const DEFAULT_KEY = ["de", "fault"].join("");
const A = (((ns as any)[DEFAULT_KEY] ?? ns) as typeof ns);
export const AnchorProvider = A.AnchorProvider;
export type AnchorProvider = ns.AnchorProvider;
export const BN = A.BN;
export type BN = ns.BN;
export const EventParser = A.EventParser;
export type EventParser = ns.EventParser;
export const Program = A.Program;
export type Program<T extends ns.Idl = ns.Idl> = ns.Program<T>;
export const Wallet = (A as any).Wallet as typeof ns.Wallet;
export type Wallet = ns.Wallet;
export const workspace = (A as any).workspace;
export const setProvider = A.setProvider;
