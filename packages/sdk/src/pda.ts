import { PublicKey } from "@solana/web3.js";
import BN from "bn.js";
import { SEEDS } from "./constants";

export const configPda = (programId: PublicKey) => PublicKey.findProgramAddressSync([SEEDS.config], programId)[0];

export const vaultPda = (programId: PublicKey) => PublicKey.findProgramAddressSync([SEEDS.vault], programId)[0];

export const marketPda = (programId: PublicKey, index: number) =>
  PublicKey.findProgramAddressSync([SEEDS.market, Buffer.from([index])], programId)[0];

export const profilePda = (programId: PublicKey, owner: PublicKey) =>
  PublicKey.findProgramAddressSync([SEEDS.profile, owner.toBuffer()], programId)[0];

export const positionPda = (programId: PublicKey, owner: PublicKey, id: BN | number | bigint) =>
  PublicKey.findProgramAddressSync(
    [SEEDS.position, owner.toBuffer(), new BN(id.toString()).toArrayLike(Buffer, "le", 8)],
    programId,
  )[0];
