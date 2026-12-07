# Cluesol: submission kit

## Links

- Live app: https://cluesol.vercel.app
- Program (devnet): https://explorer.solana.com/address/DMfyFDwZ6skNapf4X7h9tEcHtdhm2tSUX1mms9vjCoan?cluster=devnet
- Code: (your GitHub URL)
- Demo video: (your video URL)

## One-liner

Cluesol is a Solana perps exchange where your trading rules are enforced by the program, so a trade that breaks them can't be opened.

## Short description (about 100 words)

Traders rarely blow up from bad analysis. They blow up from one oversized trade, too much leverage, or a revenge trade after two losses. Cluesol puts six risk controls onchain: max loss per trade, max leverage, daily loss limit, losing-streak cooldown, a stop-loss requirement and a liquidation buffer. The Cluesol program runs 8 ordered checks on every order, and if one fails the transaction fails with a named error. Rules can be tightened instantly but loosening waits behind a timelock, and your profile can't be reset. You size trades by what you're willing to lose, not by leverage. Live on Solana devnet.

## Long description

**Problem.** Every exchange lets you set a stop. None stops you from ignoring your own rules. Discipline breaks exactly when it matters: after losses, under pressure, at 2am.

**Solution.** Cluesol turns personal trading rules into onchain restrictions. A trader creates a risk profile, a PDA tied to their wallet, holding six risk controls as seven settings (the cooldown has two: streak length and duration). Before any position account exists, `open_position` runs 8 ordered checks: order size, cooldown, stop-loss, take-profit side, margin and leverage, max loss per trade, daily loss, and the liquidation buffer. Six enforce the risk controls; two check that the order itself is valid. The first failing check aborts the transaction with its own error code (for example `CooldownActive`, 6002).

**What makes it hold.**
- Profiles can't be closed or re-created, so reconnecting never resets a losing streak.
- Tightening applies immediately; loosening waits behind a timelock.
- Execution is native to the program (vault + house pool), so there's no outside venue account to trade around the rules.
- Refused orders can be recorded onchain as failed transactions, giving an auditable record of the discipline the program enforced.

**Product.** A trading terminal with a candlestick chart and a risk-first order ticket: enter your risk and stop, and Cluesol computes size, margin, leverage and liquidation with the same integer math as the program, then simulates the order against the deployed program before you sign. A risk dashboard shows daily loss used, streak, cooldown timer, exposure and policy compliance. History decodes every program event, including refused orders.

**Tech.** Anchor 0.31 program (17 instructions); a dependency-free Rust risk engine mirrored by a BigInt TypeScript library and verified on 1,200 cross-language vectors; TypeScript SDK; keeper for price relay and stop/take-profit/liquidation triggers; Next.js 15 frontend with wallet-adapter.

**Scope, honestly.** Devnet only with a test USDC token. Trades settle against a house pool inside Cluesol, not an external perp DEX. SOL-DEMO's price is set by an operator for the scripted demo; SOL-PERP takes a keeper-relayed SOL/USD price. Stops are keeper-executed and can slip on gaps.

**Next.** Route execution to an external venue (Velocity/Drift-style CPI) while keeping funds in a Cluesol-controlled account so rules can't be bypassed; mainnet audit; shareable discipline stats.

## Demo video script (about 3 minutes)

Before recording: fresh Phantom wallet on Devnet with devnet SOL and test USDC (`pnpm test-usdc <WALLET> 1000`), SOL-DEMO price at 150 (`pnpm set-price 150`), an Ubuntu window ready for `set-price`.

| Time | Show | Say |
|---|---|---|
| 0:00 | Homepage, the refused ticket | "Most traders don't lose from bad analysis. They lose from breaking their own rules. Cluesol makes those rules impossible to break." |
| 0:15 | Launch → connect Phantom | "Your rules live in an account tied to your wallet. Reconnecting can't reset them." |
| 0:30 | Rules page: Balanced preset, create profile | "Six risk controls: ten dollars max loss per trade, 5× leverage, thirty a day, a thirty-minute cooldown after two losses in a row, a required stop, and a liquidation buffer. One transaction stores them onchain." |
| 0:50 | Account: deposit 200 test USDC | Short pause, no talking needed. |
| 1:00 | Trade, SOL-DEMO, Long, risk $10, stop $147 | "I choose what I can lose. Cluesol sizes the trade and checks it against the real program before I sign. Every check is green." Open it. |
| 1:20 | Ubuntu: `pnpm set-price 148.5`, then Close | "The market moves against me. I close for a loss." Show History. |
| 1:35 | Repeat: `pnpm set-price 150`, open, `pnpm set-price 148.5`, close | "Second loss. Cooldown starts." Show the cooldown timer on the Risk page. |
| 2:00 | Trade: leverage to 10×, Submit anyway | "This is the revenge trade. The app warns me, but I submit anyway to let the program decide." |
| 2:15 | Red rejection, error 6002, open the Explorer link | "Refused by the program: CooldownActive. The failed transaction is onchain. The website didn't block this. The program did." |
| 2:35 | History page, Rejected row; Risk page compliance | "Every refusal is recorded. Discipline, enforced by code." |
| 2:50 | Homepage | "Cluesol. Live on Solana devnet." |
