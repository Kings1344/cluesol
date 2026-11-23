# Hackathon demo (about 4 minutes)

Use a **fresh trader wallet**, because profiles can't be reset. That's part of the pitch.

## Option A: scripted (most reliable)
```bash
ANCHOR_WALLET=~/.config/solana/id.json \
TRADER_KEYPAIR=~/.config/solana/cluesol-trader.json \
pnpm demo
```
The script prints each step and an explorer link per transaction. It finishes with:
```
[9] Rejected by the Cluesol program:
 TRADE REJECTED
  Cooldown active. Try again in 30 minutes.
  error CooldownActive (6002)
  failed tx recorded on-chain: https://explorer.solana.com/tx/…?cluster=devnet
```

## Option B: live in the UI (SOL-DEMO market)
1. **Landing.** Read the headline, then click **Launch Cluesol** and connect Phantom on Devnet.
2. **Rules.** Click **Demo preset** ($10, 5x, $30/day, 2 losses → 30 min, stop required), then **Create profile on-chain**. Deposit $200 under **Account**.
3. **Trade → SOL-DEMO, Long.** Enter risk $10 and stop $147. Cluesol computes about 3.03 SOL at 5x with liquidation around $127.50, and every rule shows ✓. Open the position.
4. In a terminal, the operator moves the price:
   ```bash
   pnpm set-price 146.90
   ```
   The keeper (`pnpm keeper`) executes the stop and the loss shows in **History**. Run `pnpm set-price 150` to reset it.
5. Repeat for the second loss. The header flips to **Cooldown 29m…**.
6. Open **Advanced** and set Force leverage to **10**. The checklist shows a cooldown ✗ and a leverage ✗.
7. Click **Submit anyway — let the program decide**. The red **TRADE REJECTED · Cooldown active. Try again in 30 minutes.** banner appears with the program logs and a link to the failed transaction on-chain.

Point out to judges that the UI let you submit. The rejection came from the program, and the explorer link proves it.

## Talking points
- Rules live in a PDA. They can't be reset, and loosening them waits behind a timelock.
- Risk-first sizing: you choose the loss, and leverage is an output.
- Stops are keeper triggers, not guaranteed fills. The UI says so, and a test demonstrates a gap.
- Honest scope: a native devnet engine and house pool. Velocity CPI is the next adapter (see ARCHITECTURE.md).
