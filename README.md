# Cluesol

**Trade with discipline. Enforced by code.**

Cluesol is a risk-first perpetuals exchange on Solana. You set six risk controls first: max loss per trade, max leverage, daily loss limit, a losing-streak cooldown, a stop-loss requirement and a liquidation buffer (a minimum gap between your stop and liquidation). They are stored in your onchain profile, and the Cluesol program runs 8 ordered checks on every order. If an order breaks a rule, the transaction fails and no position is opened.

- **Live app:** https://cluesol.vercel.app
- **Program (devnet):** [`DMfyFDwZ6skNapf4X7h9tEcHtdhm2tSUX1mms9vjCoan`](https://explorer.solana.com/address/DMfyFDwZ6skNapf4X7h9tEcHtdhm2tSUX1mms9vjCoan?cluster=devnet)
- **Collateral:** Cluesol devnet test USDC, mint [`4konJUw3TTtBAtSxW5zLffsGVMajgkW761pJP71da36i`](https://explorer.solana.com/address/4konJUw3TTtBAtSxW5zLffsGVMajgkW761pJP71da36i?cluster=devnet). Not real USDC.

```
> open_position SOL-DEMO long 10x stop 147   (after two losing trades)
Program log: CLUESOL TRADE REJECTED
Program log: Cooldown active. Try again in 30 minutes.
Error Code: CooldownActive. Error Number: 6002
```

## The problem

Most traders don't blow up from bad analysis. They blow up from one oversized trade, too much leverage, or a revenge trade after two losses. Every exchange lets you set a stop. None of them stop you from ignoring your own rules. Cluesol moves those rules out of your head and into a Solana program.

## How it works

1. **Configure your risk controls.** Pick Conservative, Balanced or Aggressive, or set custom limits. One transaction creates a profile account derived from your wallet.
2. **Connect and deposit.** Phantom or Solflare on devnet. Test USDC goes into a Cluesol vault as collateral.
3. **Trade by risk, not by leverage.** You enter how much you're willing to lose and where your stop goes. The app sizes the position with the same integer math the program uses, then simulates it against the deployed program (`validate_trade`) before you sign.
4. **Rule-breaking orders are refused onchain.** `open_position` runs the same 8 checks again. The first failing check aborts the transaction with a named error.

## What the program enforces

Three numbers, three different things:

- **6 risk controls**: the rules a trader sets.
- **7 settings**: how those controls are stored in the profile (the cooldown control has two settings).
- **8 ordered checks**: what `validate_order` in `crates/cluesol-risk` runs on every `validate_trade` and `open_position`. Six enforce the risk controls; two (order size, take-profit side) check that the order itself is valid.

### The 6 risk controls and their 7 settings

| Risk control | Setting(s) in the profile | Refused when | Error |
|---|---|---|---|
| Max loss per trade | `max_loss_per_trade` | Move to stop + open and close fees + 10 bps slippage allowance exceeds the limit | 6008 `TradeRiskExceeded` |
| Max leverage | `max_leverage_bps` | Size ÷ margin is above your cap or the market's (margin must also exceed maintenance: 6006 `InsufficientMargin`) | 6007 `MaxLeverageExceeded` |
| Daily loss limit | `daily_loss_limit` | Today's realized losses already reached the limit, or realized losses + open risk + this trade would pass it (UTC day) | 6009 `DailyLossLimitReached`, 6010 `DailyRiskExceeded` |
| Losing-streak cooldown | `max_consecutive_losses`, `cooldown_secs` | The streak limit was hit and the cooldown hasn't ended | 6002 `CooldownActive` |
| Stop-loss requirement | `require_stop_loss` | The setting is on and the order has no stop, or any stop is on the wrong side of entry | 6003 `StopLossRequired`, 6004 `InvalidStopLoss` |
| Liquidation buffer | `min_liq_buffer_bps` | The order has a stop and it sits less than the buffer (% of entry) before liquidation | 6011 `LiquidationSafety` |

### The 8 ordered checks

The first failing check aborts the transaction with its error code.

| # | Check | Enforces | Error |
|---|---|---|---|
| 1 | Order size (non-zero, lot-aligned, at least the market's minimum notional) | Order validity | 6001 `InvalidSize` |
| 2 | Losing-streak cooldown | Risk control | 6002 |
| 3 | Stop-loss requirement and stop side | Risk control | 6003, 6004 |
| 4 | Take-profit side (if set) | Order validity | 6005 `InvalidTakeProfit` |
| 5 | Margin and max leverage | Risk control | 6006, 6007 |
| 6 | Max loss per trade | Risk control | 6008 |
| 7 | Daily loss limit | Risk control | 6009, 6010 |
| 8 | Liquidation buffer (if a stop is set) | Risk control | 6011 |

Around those, `open_position` also applies protocol guards: protocol not paused, market active, price no older than the market's max age (`StalePrice`), valid side, and your optional slippage limit (6013 `SlippageExceeded`). After the 8 checks pass, free collateral must cover margin plus the opening fee (`InsufficientCollateral`). `validate_trade` runs the price-freshness check, the slippage guard and the 8 checks without changing any state, which is how the app previews an order before you sign.

Other guarantees:
- **One profile per wallet.** Rules, streak, cooldown and daily loss live in a PDA that can't be closed or re-created, so reconnecting never resets them.
- **Tighten now, loosen later.** Stricter rules apply immediately. Looser rules wait behind a timelock set in the program config.
- **Refusals can be recorded.** With recording on, a refused order is sent anyway and lands onchain as a failed transaction with its error. The history page decodes these.
- **No bypass path.** Positions exist only as Cluesol accounts and collateral sits in a Cluesol vault, so there is no venue account to trade around the rules.

## The app

| Page | What it does |
|---|---|
| Home | Product overview and the refused-trade story |
| Trade | Candlestick chart, risk-based order ticket with live onchain simulation, positions, account overview |
| Risk | Daily loss gauge, streak and cooldown, exposure, policy compliance, realized PnL by day |
| Rules | Presets and custom limits, timelock status, unsaved-edit summary |
| History | Opens, closes, refused orders, cooldowns and rule changes decoded from program events, with filters and Explorer links |
| Portfolio / Account | Positions, deposit and withdraw |

Nothing in the app is mocked. Balances, positions, rules and history are read from devnet. The chart uses Pyth, with Binance public market data as a fallback.

## Honest scope

- **Devnet only, test funds only.** Collateral is a test token minted by the Cluesol admin.
- **Native execution engine.** Trades settle against a house pool inside the Cluesol program, not an external perp exchange. I looked at Velocity (formerly Drift v2) and OpenPerps; enforcing rules on a venue the user also controls directly can be bypassed, so the MVP keeps execution native. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
- **Two markets.** SOL-PERP takes a keeper-relayed SOL/USD price. SOL-DEMO's price is set by a demo operator so the losing-streak demo can be scripted; the app labels it.
- **Max market leverage is 10×** (5% maintenance margin).
- **Stops are keeper-executed triggers** at the onchain price. Gaps and delays can lose more than planned.
- **The keeper runs on GitHub Actions** ([`.github/workflows/keeper.yml`](.github/workflows/keeper.yml)): it posts the live SOL/USD price to SOL-PERP about every 30 seconds, keeps SOL-DEMO's price from expiring, and executes stops. It signs with a dedicated key that can only post prices; the admin key never leaves the operator's machine. GitHub can start scheduled runs late, so SOL-PERP may briefly show a stale price; SOL-DEMO is the most reliable market for trying Cluesol.

## Verification status

| Component | Status |
|---|---|
| `crates/cluesol-risk`: pure-Rust risk engine | 25 unit tests pass |
| `packages/risk`: BigInt TypeScript mirror used by the UI | Matches Rust on 1,200 generated vectors |
| `programs/cluesol`: Anchor program, 17 instructions | Built with Anchor 0.31.1 and deployed to devnet |
| Scripted devnet demo (`scripts/demo.ts`) | Ran end to end: two stop-outs, cooldown, 10× order refused with 6002 |
| Web app with Phantom on devnet | Manually tested: profile, deposit, open, close, losses, cooldown, refusal |
| `tests/cluesol.ts` integration tests | Written, not yet run to completion |

## Try it

1. Open https://cluesol.vercel.app with Phantom or Solflare set to **Devnet**.
2. Get devnet SOL from faucet.solana.com.
3. Test USDC: ask the team, or if you run the repo with the admin key: `pnpm test-usdc <YOUR_WALLET> 1000` (also sends 0.3 devnet SOL).
4. Create your rules, deposit, and trade. To see a refusal: lose two trades on SOL-DEMO, then drag leverage to 10× and press "Submit anyway, let the program decide". Keep "record rejected attempts" on (Order settings) to see the refusal in History and on Explorer.

## Repository layout

```
crates/cluesol-risk/   pure-Rust risk engine + vector generator
programs/cluesol/      Anchor program (state, instructions, errors, events)
packages/risk/         TS mirror of the risk engine + cross-language tests
packages/sdk/          TS client, PDAs, error decoding, price helpers
keeper/                price relay + stop/take-profit/liquidation executor
scripts/               init-devnet, demo, set-price, test-usdc
tests/                 Anchor integration tests
app/                   Next.js 15, Tailwind 4, wallet-adapter, lightweight-charts
docs/                  architecture, deployment, demo script, submission text
```

## Build locally

Prerequisites: Rust, Solana CLI 2.1.x, Anchor 0.31.1, Node 20+, pnpm.

```bash
pnpm install
anchor build
cargo test -p cluesol-risk
pnpm --filter @cluesol/risk test
cd app && pnpm dev
```

Deployment, keeper and demo steps: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), [docs/DEMO.md](docs/DEMO.md).
