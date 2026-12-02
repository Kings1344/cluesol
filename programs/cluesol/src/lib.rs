//! Cluesol — risk-first perpetuals on Solana.
//!
//! Every order passes through `cluesol_risk::validate_order` inside this program.
//! Positions only exist in this program's accounts and collateral only leaves the
//! vault through `withdraw` (free collateral) — there is no execution path that
//! skips the user's policy.
//!
//! Execution venue: a native, clearly-labelled DEVNET execution engine (house pool
//! counterparty, keeper-relayed price). See docs/ARCHITECTURE.md for why, and for
//! the Velocity (Drift v2 fork) adapter design.

#![allow(unexpected_cfgs)]

use anchor_lang::prelude::*;

pub mod errors;
pub mod events;
pub mod instructions;
pub mod state;

use instructions::*;
use state::PolicyData;

// Placeholder — replaced by `anchor keys sync` with your own program keypair.
declare_id!("DMfyFDwZ6skNapf4X7h9tEcHtdhm2tSUX1mms9vjCoan");

#[program]
pub mod cluesol {
    use super::*;

    // ---------------------------------------------------------------- admin
    pub fn initialize(ctx: Context<Initialize>, policy_timelock_secs: i64) -> Result<()> {
        instructions::admin::initialize(ctx, policy_timelock_secs)
    }

    pub fn create_market(ctx: Context<CreateMarket>, args: CreateMarketArgs) -> Result<()> {
        instructions::admin::create_market(ctx, args)
    }

    pub fn set_market_status(ctx: Context<AdminMarket>, active: bool, oracle_authority: Pubkey) -> Result<()> {
        instructions::admin::set_market_status(ctx, active, oracle_authority)
    }

    pub fn set_paused(ctx: Context<AdminConfig>, paused: bool) -> Result<()> {
        instructions::admin::set_paused(ctx, paused)
    }

    pub fn update_price(ctx: Context<UpdatePrice>, price: u64) -> Result<()> {
        instructions::admin::update_price(ctx, price)
    }

    pub fn fund_house(ctx: Context<HouseTransfer>, amount: u64) -> Result<()> {
        instructions::admin::fund_house(ctx, amount)
    }

    pub fn withdraw_house(ctx: Context<HouseTransfer>, amount: u64) -> Result<()> {
        instructions::admin::withdraw_house(ctx, amount)
    }

    // -------------------------------------------------------------- profile
    pub fn initialize_profile(ctx: Context<InitializeProfile>, policy: PolicyData) -> Result<()> {
        instructions::profile::initialize_profile(ctx, policy)
    }

    pub fn update_policy(ctx: Context<OwnerProfile>, policy: PolicyData) -> Result<()> {
        instructions::profile::update_policy(ctx, policy)
    }

    pub fn apply_pending_policy(ctx: Context<OwnerProfile>) -> Result<()> {
        instructions::profile::apply_pending_policy(ctx)
    }

    pub fn cancel_pending_policy(ctx: Context<OwnerProfile>) -> Result<()> {
        instructions::profile::cancel_pending_policy(ctx)
    }

    pub fn check_cooldown(ctx: Context<CheckCooldown>) -> Result<()> {
        instructions::profile::check_cooldown(ctx)
    }

    pub fn deposit(ctx: Context<MoveCollateral>, amount: u64) -> Result<()> {
        instructions::profile::deposit(ctx, amount)
    }

    pub fn withdraw(ctx: Context<MoveCollateral>, amount: u64) -> Result<()> {
        instructions::profile::withdraw(ctx, amount)
    }

    // ---------------------------------------------------------------- trade
    pub fn validate_trade(ctx: Context<ValidateTrade>, args: OrderArgs) -> Result<()> {
        instructions::trade::validate_trade(ctx, args)
    }

    pub fn open_position(ctx: Context<OpenPosition>, args: OrderArgs) -> Result<()> {
        instructions::trade::open_position(ctx, args)
    }

    pub fn close_position(ctx: Context<ClosePosition>) -> Result<()> {
        instructions::trade::close_position(ctx)
    }

    pub fn execute_trigger(ctx: Context<ExecuteTrigger>) -> Result<()> {
        instructions::trade::execute_trigger(ctx)
    }

    pub fn update_stop_loss(ctx: Context<UpdateStopLoss>, new_stop: u64) -> Result<()> {
        instructions::trade::update_stop_loss(ctx, new_stop)
    }
}
