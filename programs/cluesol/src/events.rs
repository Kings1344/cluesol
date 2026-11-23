use crate::state::PolicyData;
use anchor_lang::prelude::*;

#[event]
pub struct ProfileCreated {
    pub owner: Pubkey,
    pub policy: PolicyData,
    pub ts: i64,
}

#[event]
pub struct PolicyUpdated {
    pub owner: Pubkey,
    pub policy: PolicyData,
    /// false = loosening; queued until `effective_at`.
    pub applied_immediately: bool,
    pub effective_at: i64,
}

#[event]
pub struct CollateralMoved {
    pub owner: Pubkey,
    pub deposit: bool,
    pub amount: u64,
    pub free_collateral: u64,
}

#[event]
pub struct TradeValidated {
    pub owner: Pubkey,
    pub market_index: u8,
    pub side: u8,
    pub size: u64,
    pub entry_price: u64,
    pub risk_amount: u64,
    pub leverage_bps: u64,
    pub liq_price: u64,
}

#[event]
pub struct PositionOpened {
    pub owner: Pubkey,
    pub position: Pubkey,
    pub id: u64,
    pub market_index: u8,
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
    pub ts: i64,
}

/// 0 = manual close, 1 = stop-loss, 2 = take-profit, 3 = liquidation
#[event]
pub struct PositionClosed {
    pub owner: Pubkey,
    pub position: Pubkey,
    pub id: u64,
    pub market_index: u8,
    pub side: u8,
    pub size: u64,
    pub entry_price: u64,
    pub exit_price: u64,
    pub reason: u8,
    pub realized_pnl: i64,
    pub payout: u64,
    pub close_fee: u64,
    pub consecutive_losses: u8,
    pub cooldown_until: i64,
    pub daily_realized_pnl: i64,
    pub keeper: Pubkey,
    pub ts: i64,
}

#[event]
pub struct CooldownActivated {
    pub owner: Pubkey,
    pub cooldown_until: i64,
    pub ts: i64,
}

#[event]
pub struct CooldownStatus {
    pub owner: Pubkey,
    pub active: bool,
    pub remaining_secs: i64,
    pub consecutive_losses: u8,
    pub daily_realized_pnl: i64,
}

#[event]
pub struct StopLossUpdated {
    pub owner: Pubkey,
    pub position: Pubkey,
    pub old_stop: u64,
    pub new_stop: u64,
    pub risk_amount: u64,
}

#[event]
pub struct PriceUpdated {
    pub market_index: u8,
    pub price: u64,
    pub ts: i64,
}
