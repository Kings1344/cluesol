# Architecture

## Enforcement boundary

```
wallet ──signs──▶ open_position(args)
                    │
                    ├─ config not paused, market active, price fresh (≤ max_price_age)
                    ├─ slippage guard (acceptable_price)
                    ├─ cluesol_risk::validate_order  ← single source of truth
                    │     1 order size: non-zero, lot-aligned, ≥ min notional   (order validity)
                    │     2 losing-streak cooldown not active                   (risk control)
                    │     3 stop present if required, on the correct side       (risk control)
                    │     4 take-profit, if set, on the correct side            (order validity)
                    │     5 margin > maintenance, leverage ≤ min(policy, market) (risk control)
                    │     6 trade risk ≤ max_loss_per_trade                      (risk control)
                    │     7 realized loss today < limit, and + open risk + risk ≤ limit (risk control)
                    │     8 if a stop is set: stop ≥ buffer% of entry beyond liquidation (risk control)
                    ├─ free collateral ≥ margin + fee
                    └─ create Position PDA, lock margin, add open_risk
```

Terminology used everywhere in the app and docs: **6 risk controls** (what the trader sets), stored as **7 policy settings** (the cooldown control has two: `max_consecutive_losses` and `cooldown_secs`), enforced by the **8 ordered checks** in `validate_order` (six for the controls, two for order validity). The checks run in a fixed order, so the most important reason gets reported. During a cooldown, a 10x trade reports `CooldownActive`, not `MaxLeverageExceeded`.

## Accounts (PDAs)

| Seed | Account | Notes |
|---|---|---|
| `["config"]` | Config | admin, collateral mint, vault, policy timelock, house balance, total user collateral |
| `["vault"]` | Token account | authority = config PDA; holds all USDC |
| `["market", index]` | Market | oracle authority, price, max age, fee/margin/leverage/lot params, OI |
| `["profile", owner]` | RiskProfile | policy, pending policy, risk state, collateral, stats. **No close instruction, so it can never be reset** |
| `["position", owner, id_le]` | Position | closed on exit (rent back to owner); history lives in events |

**Invariant:** `vault.amount == house_balance + total_user_collateral`. The tests assert it.

## Anti-bypass measures

- **No reset:** `init` (not `init_if_needed`) on the profile, and there's no close instruction. Reconnecting a wallet or switching frontends doesn't touch on-chain state.
- **Loosening is time-locked.** `is_loosening` covers higher limits, higher leverage, more losses allowed before a cooldown, a shorter cooldown, turning off the stop requirement, and a smaller buffer. Those changes queue behind `config.policy_timelock_secs`. Tightening applies immediately.
- **Stops only tighten.** `update_stop_loss` rejects any widening, and open risk can only go down.
- **The engine is the only venue.** Positions and collateral exist only in Cluesol accounts. Withdrawals touch free collateral only.
- **Closing is always allowed,** including during a cooldown. It reduces risk.

## Instructions

- **Admin:** `initialize`, `create_market`, `set_market_status`, `set_paused`, `update_price` (oracle authority), `fund_house`, `withdraw_house`
- **Profile:** `initialize_profile`, `update_policy`, `apply_pending_policy`, `cancel_pending_policy`, `check_cooldown`, `deposit`, `withdraw`
- **Trading:**
  - `validate_trade`: dry run used for simulation
  - `open_position`
  - `close_position`
  - `execute_trigger`: permissionless keeper call for stop / TP / liquidation at the current price
  - `update_stop_loss`

## Loss tracking

`record_close` runs on every exit:

1. Roll the UTC day.
2. Add realized PnL, after both fees, to the daily total.
3. Release the position's open risk.
4. A loss increments the streak. Reaching `max_consecutive_losses` sets `cooldown_until = now + cooldown_secs` and resets the streak.
5. A win or break-even resets the streak.

## Frontend ↔ program consistency

`crates/cluesol-risk` is the only implementation the program uses. `packages/risk` mirrors it with BigInt. `examples/gen_vectors.rs` writes 1,200 cases, covering sizing, validation outcomes and settlement, to `packages/risk/test/vectors.csv`. The TS tests require byte-identical results. The integration test also checks that an opened position's stored liquidation price, risk and leverage equal what the frontend computed.

## Why not Velocity or OpenPerps (yet)

- **Velocity Protocol v1** (`velocity-exchange/velocity-v1`) is a Drift v2 fork with programs, TS/Rust SDKs and keepers.
  - Drift-style **delegates** can place orders, but the account authority can still trade directly. That would bypass Cluesol.
  - A secure integration makes a **Cluesol PDA the authority** of the user's Velocity sub-account. Every order then goes through a Cluesol CPI that first runs `validate_order`, and stops become reduce-only trigger orders on Velocity.
  - That needs Velocity's devnet program, its oracle setup and its CPI account layout. I couldn't verify or test those offline, so it's left as the next adapter. The `cluesol_risk` crate and the `OrderArgs` interface are built to plug into it.
- **OpenPerps** is described as a permissionless Solana perp DEX for any token with a DEX pool. I couldn't find a verified public SDK or repository, so it was not integrated.

## Oracle

- **SOL-PERP:** the keeper pulls Pyth Hermes SOL/USD (feed `0xef0d8b…b56d`) and calls `update_price`. This trusts the keeper key. It is not Pyth-verified on-chain.
- **Production path:** read a Pyth pull-oracle `PriceUpdateV2` account inside `fresh_price` (via `pyth-solana-receiver-sdk`) and drop the relay.
