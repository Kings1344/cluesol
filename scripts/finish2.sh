#!/usr/bin/env bash
# Cluesol finish part 2: fix Anchor ESM import, then test USDC, markets, website config, demo (devnet via Helius).
set -o pipefail
export PATH="$HOME/.cargo/bin:$HOME/.local/share/solana/install/active_release/bin:$PATH"
export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh" >/dev/null 2>&1
RPC="${CLUESOL_RPC:?set CLUESOL_RPC to your devnet RPC URL}"
WIN="/mnt/c/Users/USER PC/Downloads"
cd ~/cluesol || exit 1
exec > >(tee "$WIN/cluesol-finish2.log") 2>&1
step(){ echo; echo "=================== $* ==================="; }
die(){ echo; echo "!!!!! STOPPED: $*"; echo "Send a photo or cluesol-finish2.log to Claude."; exit 1; }

step "1. fix Anchor import for Node ESM"
cat > packages/sdk/src/anchor-compat.ts <<'TSEOF'
/**
 * @coral-xyz/anchor ships CommonJS; Node's native ESM loader can't see some of its
 * named exports (e.g. BN). Import Anchor values from here so scripts work under tsx/Node ESM.
 */
import * as ns from "@coral-xyz/anchor";
const A = ((ns as any).default ?? ns) as typeof ns;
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
TSEOF
sed -i '1s#.*#import { AnchorProvider, BN, EventParser, Program } from "./anchor-compat";#' packages/sdk/src/client.ts
grep -q anchor-compat packages/sdk/src/index.ts || echo 'export * from "./anchor-compat";' >> packages/sdk/src/index.ts
sed -i 's#import { AnchorProvider, Wallet } from "@coral-xyz/anchor";#import { AnchorProvider, Wallet } from "@cluesol/sdk";#' scripts/env.ts
sed -i 's#import { BN } from "@coral-xyz/anchor";#import { BN } from "@cluesol/sdk";#' scripts/init-devnet.ts
sed -i 's#^import \* as anchor from "@coral-xyz/anchor";#import { setProvider, workspace } from "@cluesol/sdk";#; s#^import { AnchorProvider, BN, Program, Wallet } from "@coral-xyz/anchor";#import { AnchorProvider, BN, Program, Wallet } from "@cluesol/sdk";#; s#anchor.setProvider(provider);#setProvider(provider);#; s#anchor.workspace.Cluesol#workspace.Cluesol#' tests/cluesol.ts
echo "patched"

PID=$(solana address -k target/deploy/cluesol-keypair.json)
ADMIN=$(solana address)
export ANCHOR_PROVIDER_URL="$RPC" ANCHOR_WALLET=$HOME/.config/solana/id.json NEXT_PUBLIC_SOLANA_CLUSTER=devnet NEXT_PUBLIC_CLUESOL_PROGRAM_ID=$PID
echo "program $PID   admin $ADMIN"
solana balance --url "$RPC"

step "2. test USDC"
npx tsx scripts/test-usdc.ts || die "test USDC failed"
MINT=$(cat .cluesol-mint)

step "3. protocol + markets"
export NEXT_PUBLIC_COLLATERAL_MINT=$MINT KEEPER_PUBKEY=$ADMIN POLICY_TIMELOCK_SECS=300 HOUSE_FUND_USDC=5000
npx tsx scripts/init-devnet.ts || die "protocol init failed"

step "4. website config"
cat > app/.env.local <<ENVEOF
NEXT_PUBLIC_SOLANA_CLUSTER=devnet
NEXT_PUBLIC_DEVNET_RPC_URL=$RPC
NEXT_PUBLIC_LOCALNET_RPC_URL=http://127.0.0.1:8899
NEXT_PUBLIC_CLUESOL_PROGRAM_ID=$PID
NEXT_PUBLIC_COLLATERAL_MINT=$MINT
ENVEOF
cat app/.env.local

step "5. hackathon demo on devnet"
TRADER_KEYPAIR=$ANCHOR_WALLET npx tsx scripts/demo.ts || echo "(demo reported a problem - see above)"

step "DONE"
echo "Program:  https://explorer.solana.com/address/$PID?cluster=devnet"
echo "Test USDC mint: $MINT"
