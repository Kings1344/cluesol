# Cluesol

**Trade with discipline. Enforced by code.**

Cluesol is a risk-first perpetuals exchange on Solana. You set your trading rules first: max loss per trade, max leverage, daily loss limit, a losing-streak cooldown, a mandatory stop-loss and a minimum gap between your stop and liquidation. The rules are stored in your onchain profile, and the Cluesol program checks every order against them. If an order breaks a rule, the transaction fails and no position is opened.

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

1. **Configure your rules.** Pick Conservative, Balanced or Aggressive, or set custom limits. One transaction creates a profile account derived from your wallet.
2. **Connect and deposit.** Phantom or Solflare on devnet. Test USDC goes into a Cluesol vault as collateral.
3. **Trade by risk, not by leverage.** You enter how much you're willing to lose and where your stop goes. The app sizes the position with the same integer math the program uses, then simulates it against the deployed program (`validate_trade`) before you sign.
4. **Rule-breaking orders are refused onchain.** `open_position` re-runs every check. The first failing rule aborts the transaction with a named error.

## What the program enforces

| Rule | Refused when | Error |
|---|---|---|
| Max loss per trade | Move to stop + open/close fees + 10 bps slippage allowance exceeds your limit | 6008 `TradeRiskExceeded` |
| Max leverage | Size ÷ margin is above your cap or the market's | 6007 `MaxLeverageExceeded` |
| Daily loss limit | Today's realized losses + risk already open would pass your limit (UTC day) | 6010 `DailyRiskExceeded` |
| Losing-streak cooldown | You hit your streak limit and the cooldown hasn't ended | 6002 `CooldownActive` |
| Stop-loss required | The order has no stop | 6003 `StopLossRequired` |
| Stop on the right side | A long's stop is above entry, or a short's is below | 6004 `InvalidStopLoss` |
| Liquidation safety | Liquidation would be hit before the stop (minimum buffer, % of entry) | 6011 `LiquidationSafety` |

Checks run in this order: size, cooldown, stop, take-profit, margin and leverage, risk per trade, daily loss, liquidation buffer.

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
