# Cluesol

**Your trading rules. Enforced onchain.**

Cluesol is a risk-first perpetuals exchange on Solana. Before you can trade, you set your own rules: max loss per trade, max leverage, daily loss limit, a loss-streak cooldown, a mandatory stop-loss, and a minimum gap between stop and liquidation. A Solana program enforces them. If a trade breaks a rule, the transaction fails.

```
> open_position SOL-DEMO long 10x stop 147   (after two losing trades)
Program log: CLUESOL TRADE REJECTED
Program log: Cooldown active. Try again in 30 minutes.
Error Code: CooldownActive. Error Number: 6002
```

## Status: what's verified and what isn't

| Component | State | Verified here? |
|---|---|---|
| `crates/cluesol-risk`: risk engine (sizing, liquidation, all 7 rules, cooldown, daily window, policy timelock, settlement) | Complete | ✅ 25 Rust unit tests pass |
| `packages/risk`: BigInt TypeScript copy used by the UI | Complete | ✅ Matches Rust exactly on 1,200 generated vectors |
| `packages/sdk`: TS client, error decoding, Pyth helpers | Complete | ✅ Error-table and log-parsing tests pass. Client calls are untested until the IDL exists |
| `programs/cluesol`: Anchor program (17 instructions) | Complete source | ⚠️ **Not compiled yet.** The build machine had no network access, so Anchor and Solana crates couldn't be downloaded. Run `anchor build` first and fix anything it reports |
| `tests/cluesol.ts`: integration tests (rules, malicious callers, full demo, invariants) | Complete source | ⚠️ Not run yet. Needs `anchor test` |
| `app/`: Next.js frontend, 8 pages | Complete | ✅ Rendered in Chromium with mocked chain data, no runtime errors. ⚠️ `next build` hasn't been run (no packages installed) |
| `keeper/`: Pyth price relay + stop/TP/liquidation executor | Complete source | ⚠️ Not run |
| Devnet deployment | — | ❌ Not deployed. There's no program ID yet. `C1ueso…111` is a placeholder |

## Execution venue: honest scope

I looked at Velocity (formerly Drift v2, Apache-2.0, `@velocity-exchange/sdk`) and OpenPerps. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#why-not-velocity-or-openperps-yet).

Enforcing rules on someone else's venue has a catch. A user who still controls the venue account can always trade there directly and skip Cluesol. Delegation alone doesn't stop that.

So this MVP uses a **native devnet execution engine** inside the Cluesol program:
- Positions exist only as Cluesol accounts.
- Collateral sits in a Cluesol vault PDA.
- The counterparty is a house pool.
- That leaves no bypass path.

There are two markets:
- **SOL-PERP:** the keeper relays the Pyth SOL/USD price from Hermes onto the chain.
- **SOL-DEMO:** a demo operator sets the price, so the demo can be scripted. The UI labels it "Demo operator (simulated)".

None of this is a real perp DEX, and nothing uses real funds.

## Layout

```
crates/cluesol-risk/   pure-Rust risk engine (no deps) + vector generator
programs/cluesol/      Anchor program (state, instructions, errors, events)
packages/risk/         TS mirror of the risk engine + cross-language tests
packages/sdk/          TS client, PDAs, error decoding, Pyth helpers
keeper/                price relay + trigger executor
scripts/               init-devnet, demo, IDL sync
tests/                 Anchor integration tests
app/                   Next.js 15 + Tailwind 4 + wallet-adapter + lightweight-charts
docs/                  architecture, deployment, demo script
```

## Quick start (localnet)

Prerequisites: Rust, Solana CLI 2.1.x, Anchor 0.31.1 (`avm install 0.31.1`), Node 20+, pnpm.

```bash
pnpm install
anchor keys sync              # puts your program id into lib.rs + Anchor.toml
anchor build && bash scripts/sync-idl.sh
cargo test -p cluesol-risk    # risk engine
pnpm --filter @cluesol/risk test
pnpm --filter @cluesol/sdk test
anchor test                   # local validator + integration tests
```

For devnet deployment, the keeper, the frontend and the hackathon demo, see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) and [docs/DEMO.md](docs/DEMO.md). Environment variables are documented in [.env.example](.env.example).

## Values you need to provide

1. **Program ID:** from `anchor keys sync` and then `anchor deploy`. Set it as `NEXT_PUBLIC_CLUESOL_PROGRAM_ID`.
2. **Funded devnet keypairs:** one for the admin/demo operator, one for the keeper, one for the trader. Get SOL from `solana airdrop` or faucet.solana.com.
3. **Devnet USDC:** from faucet.circle.com, for the trader and for seeding the house pool.
4. **Devnet RPC URL (optional):** the public endpoint is rate-limited.

## Risk model (estimates, not guarantees)

- **Size:** the largest lot-aligned size where *price move to stop + open fee + close fee + 10 bps slippage allowance* is no more than your risk budget.
- **Margin:** the larger of `notional / min(policy, market) max leverage` and the margin that keeps liquidation at least your buffer (% of entry) beyond the stop.
- **Liquidation:** isolated, where `margin + PnL = 5% of entry notional`.
- **Fees:** 5 bps taker fee on open and on close.
- **Stops are keeper-executed triggers.** They fill at the on-chain price when executed. Gaps can produce bigger losses, and a test covers this case.
