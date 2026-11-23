# Deployment (devnet)

## 1. Toolchain
```bash
sh -c "$(curl -sSfL https://release.anza.xyz/v2.1.21/install)"
cargo install --git https://github.com/coral-xyz/anchor avm --force && avm install 0.31.1 && avm use 0.31.1
corepack enable && pnpm install
```

## 2. Keys and funds
```bash
solana config set --url devnet
solana-keygen new -o ~/.config/solana/id.json            # admin + SOL-DEMO operator (skip if you have one)
solana-keygen new -o ~/.config/solana/cluesol-keeper.json
solana-keygen new -o ~/.config/solana/cluesol-trader.json
solana airdrop 5   # repeat per key, or use faucet.solana.com
```
Then get devnet USDC from https://faucet.circle.com (network: Solana Devnet) for the trader, plus the admin if you're seeding the house pool.

## 3. Build and deploy
```bash
anchor keys sync                     # writes your program id into lib.rs and Anchor.toml
anchor build && bash scripts/sync-idl.sh
anchor deploy --provider.cluster devnet
```
`anchor build` hasn't been run on this code yet. Fix any compile errors before deploying.

## 4. Initialize the protocol
```bash
export ANCHOR_PROVIDER_URL=https://api.devnet.solana.com
export ANCHOR_WALLET=~/.config/solana/id.json
export KEEPER_PUBKEY=$(solana-keygen pubkey ~/.config/solana/cluesol-keeper.json)
export POLICY_TIMELOCK_SECS=3600 HOUSE_FUND_USDC=500
pnpm init:devnet
```
This creates the config and vault, **SOL-PERP** (market 0, keeper-relayed Pyth price, 120 s max age) and **SOL-DEMO** (market 1, operator price), then funds the house pool.

## 5. Keeper (keep it running)
```bash
KEEPER_KEYPAIR=~/.config/solana/cluesol-keeper.json pnpm keeper
```
If the keeper stops, SOL-PERP goes stale and the program rejects orders with `StalePrice`. That's intended.

## 6. Frontend
```bash
cp .env.example app/.env.local   # set NEXT_PUBLIC_CLUESOL_PROGRAM_ID
pnpm dev                          # http://localhost:3000
```
Vercel settings: root directory `app`, install command `pnpm install` (run from the repo root), and the same `NEXT_PUBLIC_*` variables. Commit `packages/sdk/src/idl/` before deploying the frontend, or run `anchor build` in CI.
