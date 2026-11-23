use anchor_lang::prelude::*;
use cluesol_risk::{MarketParams, Policy, RiskState};

pub const CONFIG_SEED: &[u8] = b"config";
pub const VAULT_SEED: &[u8] = b"vault";
pub const MARKET_SEED: &[u8] = b"market";
pub const PROFILE_SEED: &[u8] = b"profile";
pub const POSITION_SEED: &[u8] = b"position";

/// Global protocol configuration. One per deployment.
#[account]
#[derive(InitSpace)]
pub struct Config {
    pub admin: Pubkey,
    /// Collateral mint (USDC on devnet: 4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU).
    pub collateral_mint: Pubkey,
    pub collateral_decimals: u8,
    /// Token account owned by the config PDA holding all user collateral and the house pool.
    pub vault: Pubkey,
    /// Seconds a policy loosening must wait before it can be applied.
    pub policy_timelock_secs: i64,
    /// Counterparty pool for the native devnet execution engine (micro-USD).
    pub house_balance: u64,
    /// Sum of all users' free + locked collateral (micro-USD). Invariant:
    /// vault.amount >= house_balance + total_user_collateral.
    pub total_user_collateral: u64,
    pub paused: bool,
    pub bump: u8,
    pub vault_bump: u8,
}

/// A perpetual market served by Cluesol's native devnet execution engine.
#[account]
#[derive(InitSpace)]
pub struct Market {
    pub index: u8,
    pub symbol: [u8; 16],
    /// Key allowed to push prices. For SOL-PERP this is the keeper that relays
    /// Pyth Hermes prices; for SOL-DEMO it is the demo operator.
    pub oracle_authority: Pubkey,
    /// true = price is set manually by an operator for demonstrations. The UI labels it.
    pub is_demo_oracle: bool,
    pub price: u64,
    pub price_ts: i64,
    pub max_price_age_secs: u32,
    pub taker_fee_bps: u16,
    pub maint_margin_bps: u16,
    pub slippage_buffer_bps: u16,
    pub max_leverage_bps: u32,
    pub lot_size: u64,
    pub min_notional: u64,
    pub open_interest_long: u64,
    pub open_interest_short: u64,
    pub active: bool,
    pub bump: u8,
}

impl Market {
    pub fn params(&self) -> MarketParams {
        MarketParams {
            taker_fee_bps: self.taker_fee_bps,
            maint_margin_bps: self.maint_margin_bps,
            slippage_buffer_bps: self.slippage_buffer_bps,
            max_leverage_bps: self.max_leverage_bps,
            lot_size: self.lot_size,
            min_notional: self.min_notional,
        }
    }
}

/// User-chosen trading rules, as passed to instructions and stored on the profile.
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Debug, PartialEq, Eq, InitSpace)]
pub struct PolicyData {
    pub max_loss_per_trade: u64,
    pub max_leverage_bps: u32,
    pub daily_loss_limit: u64,
    pub max_consecutive_losses: u8,
    pub cooldown_secs: u32,
    pub require_stop_loss: bool,
    pub min_liq_buffer_bps: u16,
}

impl From<PolicyData> for Policy {
    fn from(p: PolicyData) -> Policy {
        Policy {
            max_loss_per_trade: p.max_loss_per_trade,
            max_leverage_bps: p.max_leverage_bps,
            daily_loss_limit: p.daily_loss_limit,
            max_consecutive_losses: p.max_consecutive_losses,
            cooldown_secs: p.cooldown_secs,
            require_stop_loss: p.require_stop_loss,
            min_liq_buffer_bps: p.min_liq_buffer_bps,
        }
    }
}

/// One per wallet, at PDA ["profile", owner]. There is deliberately no
/// instruction that closes or re-initializes it, so loss streaks, cooldowns and
/// daily PnL survive reconnects, new browser sessions and new frontends.
#[account]
#[derive(InitSpace)]
pub struct RiskProfile {
    pub owner: Pubkey,
    pub policy: PolicyData,
    pub has_pending_policy: bool,
    pub pending_policy: PolicyData,
    pub pending_effective_at: i64,

    pub daily_realized_pnl: i64,
    pub day_index: i64,
    pub consecutive_losses: u8,
    pub cooldown_until: i64,
    pub open_risk: u64,
    pub open_positions: u16,

    pub free_collateral: u64,
    pub locked_collateral: u64,

    pub total_realized_pnl: i64,
    pub total_trades: u64,
    pub total_wins: u64,
    pub total_losses: u64,
    pub cooldowns_triggered: u32,
    pub next_position_id: u64,

    pub created_at: i64,
    pub updated_at: i64,
    pub bump: u8,
}

impl RiskProfile {
    pub fn risk_state(&self) -> RiskState {
        RiskState {
            daily_realized_pnl: self.daily_realized_pnl,
            day_index: self.day_index,
            consecutive_losses: self.consecutive_losses,
            cooldown_until: self.cooldown_until,
            open_risk: self.open_risk,
        }
    }
    pub fn set_risk_state(&mut self, s: &RiskState) {
        self.daily_realized_pnl = s.daily_realized_pnl;
        self.day_index = s.day_index;
        self.consecutive_losses = s.consecutive_losses;
        self.cooldown_until = s.cooldown_until;
        self.open_risk = s.open_risk;
    }
}

/// An open position. Closed positions are deleted (rent returned to the owner);
/// their history lives in `PositionClosed` events.
#[account]
#[derive(InitSpace)]
pub struct Position {
    pub owner: Pubkey,
    pub market: Pubkey,
    pub market_index: u8,
    pub id: u64,
    /// 0 = long, 1 = short
    pub side: u8,
    pub size: u64,
    pub entry_price: u64,
    pub margin: u64,
    pub open_fee: u64,
    pub stop_price: u64,
    pub take_profit_price: u64,
    pub liq_price: u64,
    pub risk_amount: u64,
    pub leverage_bps: u64,
    pub opened_at: i64,
    pub bump: u8,
}
