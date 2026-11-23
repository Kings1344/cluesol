use crate::errors::{risk_err, CluesolError};
use crate::events::*;
use crate::state::*;
use anchor_lang::prelude::*;
use cluesol_risk::{self as risk, OrderRequest, RiskError, Side, Trigger};

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Debug)]
pub struct OrderArgs {
    /// 0 = long, 1 = short
    pub side: u8,
    /// Base units, 9 decimals, multiple of the market lot size.
    pub size: u64,
    /// Position margin in micro-USD (the opening fee is charged on top).
    pub margin: u64,
    /// 0 = none (rejected if the policy requires a stop).
    pub stop_price: u64,
    /// 0 = none.
    pub take_profit_price: u64,
    /// Slippage guard for the market order; 0 disables.
    pub acceptable_price: u64,
}

fn fresh_price(market: &Market, now: i64) -> Result<u64> {
    let age = now.saturating_sub(market.price_ts);
    require!(
        age >= 0 && age <= market.max_price_age_secs as i64,
        CluesolError::StalePrice
    );
    require!(market.price > 0, CluesolError::StalePrice);
    Ok(market.price)
}

/// Runs every rule. On rejection, logs a human-readable reason (including the
/// remaining cooldown) before returning the typed error.
fn validate(
    profile: &RiskProfile,
    market: &Market,
    args: &OrderArgs,
    price: u64,
    now: i64,
) -> Result<(Side, risk::TradeQuote)> {
    let side = Side::from_u8(args.side).ok_or(CluesolError::InvalidSide)?;
    let state = profile.risk_state();
    if let Err(e) = risk::check_acceptable_price(side, price, args.acceptable_price) {
        msg!(
            "CLUESOL TRADE REJECTED: oracle {} beyond acceptable {}",
            price,
            args.acceptable_price
        );
        return Err(risk_err(e));
    }
    let order = OrderRequest {
        side,
        size: args.size,
        margin: args.margin,
        stop_price: args.stop_price,
        take_profit_price: args.take_profit_price,
    };
    match risk::validate_order(&market.params(), &profile.policy.into(), &state, &order, price, now) {
        Ok(q) => Ok((side, q)),
        Err(RiskError::CooldownActive) => {
            let remaining = risk::cooldown_remaining(&state, now);
            let minutes = (remaining + 59) / 60;
            msg!("CLUESOL TRADE REJECTED");
            msg!("Cooldown active. Try again in {} minutes.", minutes);
            msg!("cooldown_remaining_secs={}", remaining);
            Err(risk_err(RiskError::CooldownActive))
        }
        Err(e) => {
            msg!("CLUESOL TRADE REJECTED: {:?}", e);
            Err(risk_err(e))
        }
    }
}

// ------------------------------------------------------------- validate trade

/// Dry run: validates an order against the owner's on-chain policy and state
/// without changing anything. Clients simulate this to preview a trade.
#[derive(Accounts)]
pub struct ValidateTrade<'info> {
    #[account(seeds = [PROFILE_SEED, profile.owner.as_ref()], bump = profile.bump)]
    pub profile: Account<'info, RiskProfile>,
    #[account(seeds = [MARKET_SEED, &[market.index]], bump = market.bump)]
    pub market: Account<'info, Market>,
}

pub fn validate_trade(ctx: Context<ValidateTrade>, args: OrderArgs) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let market = &ctx.accounts.market;
    let price = fresh_price(market, now)?;
    let (_, q) = validate(&ctx.accounts.profile, market, &args, price, now)?;
    emit!(TradeValidated {
        owner: ctx.accounts.profile.owner,
        market_index: market.index,
        side: args.side,
        size: args.size,
        entry_price: q.entry_price,
        risk_amount: q.risk_amount,
        leverage_bps: q.leverage_bps,
        liq_price: q.liq_price,
    });
    Ok(())
}

// --------------------------------------------------------------- open position

#[derive(Accounts)]
pub struct OpenPosition<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [MARKET_SEED, &[market.index]], bump = market.bump)]
    pub market: Account<'info, Market>,
    #[account(
        mut,
        seeds = [PROFILE_SEED, owner.key().as_ref()],
        bump = profile.bump,
        has_one = owner
    )]
    pub profile: Account<'info, RiskProfile>,
    #[account(
        init,
        payer = owner,
        space = 8 + Position::INIT_SPACE,
        seeds = [POSITION_SEED, owner.key().as_ref(), &profile.next_position_id.to_le_bytes()],
        bump
    )]
    pub position: Account<'info, Position>,
    pub system_program: Program<'info, System>,
}

pub fn open_position(ctx: Context<OpenPosition>, args: OrderArgs) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    require!(!ctx.accounts.config.paused, CluesolError::Paused);
    require!(ctx.accounts.market.active, CluesolError::MarketInactive);
    let price = fresh_price(&ctx.accounts.market, now)?;

    // Roll the daily window before validating so state is consistent.
    {
        let p = &mut ctx.accounts.profile;
        let mut s = p.risk_state();
        risk::roll_day(&mut s, now);
        p.set_risk_state(&s);
    }

    let (side, q) = validate(&ctx.accounts.profile, &ctx.accounts.market, &args, price, now)?;

    let cost = args.margin.checked_add(q.open_fee).ok_or(CluesolError::MathOverflow)?;
    require!(
        cost <= ctx.accounts.profile.free_collateral,
        CluesolError::InsufficientCollateral
    );

    let position_key = ctx.accounts.position.key();
    let market_key = ctx.accounts.market.key();

    let profile = &mut ctx.accounts.profile;
    let id = profile.next_position_id;
    profile.free_collateral -= cost;
    profile.locked_collateral = profile
        .locked_collateral
        .checked_add(args.margin)
        .ok_or(CluesolError::MathOverflow)?;
    profile.open_risk = profile
        .open_risk
        .checked_add(q.risk_amount)
        .ok_or(CluesolError::MathOverflow)?;
    profile.open_positions = profile
        .open_positions
        .checked_add(1)
        .ok_or(CluesolError::MathOverflow)?;
    profile.next_position_id = id.checked_add(1).ok_or(CluesolError::MathOverflow)?;
    profile.updated_at = now;

    let config = &mut ctx.accounts.config;
    config.house_balance = config
        .house_balance
        .checked_add(q.open_fee)
        .ok_or(CluesolError::MathOverflow)?;
    config.total_user_collateral = config
        .total_user_collateral
        .checked_sub(q.open_fee)
        .ok_or(CluesolError::MathOverflow)?;

    let market = &mut ctx.accounts.market;
    match side {
        Side::Long => {
            market.open_interest_long = market
                .open_interest_long
                .checked_add(args.size)
                .ok_or(CluesolError::MathOverflow)?
        }
        Side::Short => {
            market.open_interest_short = market
                .open_interest_short
                .checked_add(args.size)
                .ok_or(CluesolError::MathOverflow)?
        }
    }

    let pos = &mut ctx.accounts.position;
    pos.owner = ctx.accounts.owner.key();
    pos.market = market_key;
    pos.market_index = market.index;
    pos.id = id;
    pos.side = side.as_u8();
    pos.size = args.size;
    pos.entry_price = q.entry_price;
    pos.margin = args.margin;
    pos.open_fee = q.open_fee;
    pos.stop_price = args.stop_price;
    pos.take_profit_price = args.take_profit_price;
    pos.liq_price = q.liq_price;
    pos.risk_amount = q.risk_amount;
    pos.leverage_bps = q.leverage_bps;
    pos.opened_at = now;
    pos.bump = ctx.bumps.position;

    emit!(PositionOpened {
        owner: pos.owner,
        position: position_key,
        id,
        market_index: pos.market_index,
        side: pos.side,
        size: pos.size,
        entry_price: pos.entry_price,
        margin: pos.margin,
        open_fee: pos.open_fee,
        stop_price: pos.stop_price,
        take_profit_price: pos.take_profit_price,
        liq_price: pos.liq_price,
        risk_amount: pos.risk_amount,
        leverage_bps: pos.leverage_bps,
        ts: now,
    });
    Ok(())
}

// --------------------------------------------------------------- settlement

pub const REASON_MANUAL: u8 = 0;
pub const REASON_STOP_LOSS: u8 = 1;
pub const REASON_TAKE_PROFIT: u8 = 2;
pub const REASON_LIQUIDATION: u8 = 3;

#[allow(clippy::too_many_arguments)]
fn settle_position(
    config: &mut Config,
    market: &mut Market,
    profile: &mut RiskProfile,
    pos: &Position,
    position_key: Pubkey,
    exit_price: u64,
    reason: u8,
    keeper: Pubkey,
    now: i64,
) -> Result<()> {
    let side = Side::from_u8(pos.side).ok_or(CluesolError::InvalidSide)?;
    let (raw_payout, raw_realized, close_fee) = risk::settle(
        &market.params(),
        side,
        pos.size,
        pos.entry_price,
        exit_price,
        pos.margin,
        pos.open_fee,
    )
    .map_err(risk_err)?;

    // House pool is the counterparty. Profits beyond its balance are capped (devnet engine only).
    let mut payout = raw_payout;
    let mut realized = raw_realized;
    if payout > pos.margin {
        let profit = payout - pos.margin;
        if profit > config.house_balance {
            payout = pos.margin + config.house_balance;
            realized = (config.house_balance as i64) - (pos.open_fee as i64);
            msg!("house pool exhausted: profit capped");
        }
        config.house_balance -= payout - pos.margin;
    } else {
        config.house_balance = config
            .house_balance
            .checked_add(pos.margin - payout)
            .ok_or(CluesolError::MathOverflow)?;
    }
    config.total_user_collateral = config
        .total_user_collateral
        .checked_sub(pos.margin)
        .and_then(|x| x.checked_add(payout))
        .ok_or(CluesolError::MathOverflow)?;

    profile.locked_collateral = profile
        .locked_collateral
        .checked_sub(pos.margin)
        .ok_or(CluesolError::MathOverflow)?;
    profile.free_collateral = profile
        .free_collateral
        .checked_add(payout)
        .ok_or(CluesolError::MathOverflow)?;

    let mut state = profile.risk_state();
    let outcome =
        risk::record_close(&mut state, &profile.policy.into(), pos.risk_amount, realized, now).map_err(risk_err)?;
    profile.set_risk_state(&state);
    profile.total_realized_pnl = profile
        .total_realized_pnl
        .checked_add(realized)
        .ok_or(CluesolError::MathOverflow)?;
    profile.total_trades = profile.total_trades.saturating_add(1);
    if realized < 0 {
        profile.total_losses = profile.total_losses.saturating_add(1);
    } else {
        profile.total_wins = profile.total_wins.saturating_add(1);
    }
    profile.open_positions = profile.open_positions.saturating_sub(1);
    profile.updated_at = now;

    match side {
        Side::Long => market.open_interest_long = market.open_interest_long.saturating_sub(pos.size),
        Side::Short => market.open_interest_short = market.open_interest_short.saturating_sub(pos.size),
    }

    emit!(PositionClosed {
        owner: pos.owner,
        position: position_key,
        id: pos.id,
        market_index: pos.market_index,
        side: pos.side,
        size: pos.size,
        entry_price: pos.entry_price,
        exit_price,
        reason,
        realized_pnl: realized,
        payout,
        close_fee,
        consecutive_losses: profile.consecutive_losses,
        cooldown_until: profile.cooldown_until,
        daily_realized_pnl: profile.daily_realized_pnl,
        keeper,
        ts: now,
    });
    if outcome.cooldown_activated {
        profile.cooldowns_triggered = profile.cooldowns_triggered.saturating_add(1);
        msg!("Cooldown activated until {}", profile.cooldown_until);
        emit!(CooldownActivated {
            owner: pos.owner,
            cooldown_until: profile.cooldown_until,
            ts: now
        });
    }
    Ok(())
}

// --------------------------------------------------------------- close (owner)

#[derive(Accounts)]
pub struct ClosePosition<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [MARKET_SEED, &[market.index]], bump = market.bump, address = position.market)]
    pub market: Account<'info, Market>,
    #[account(
        mut,
        seeds = [PROFILE_SEED, owner.key().as_ref()],
        bump = profile.bump,
        has_one = owner
    )]
    pub profile: Account<'info, RiskProfile>,
    #[account(
        mut,
        close = owner,
        has_one = owner,
        seeds = [POSITION_SEED, owner.key().as_ref(), &position.id.to_le_bytes()],
        bump = position.bump
    )]
    pub position: Account<'info, Position>,
}

/// Closing reduces risk and is always allowed, including during cooldown.
pub fn close_position(ctx: Context<ClosePosition>) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let price = fresh_price(&ctx.accounts.market, now)?;
    let key = ctx.accounts.position.key();
    let owner = ctx.accounts.owner.key();
    let pos = (*ctx.accounts.position).clone();
    settle_position(
        &mut ctx.accounts.config,
        &mut ctx.accounts.market,
        &mut ctx.accounts.profile,
        &pos,
        key,
        price,
        REASON_MANUAL,
        owner,
        now,
    )
}

// ------------------------------------------------------ trigger (permissionless)

#[derive(Accounts)]
pub struct ExecuteTrigger<'info> {
    /// Any keeper may execute a position whose stop-loss, take-profit or
    /// liquidation condition is met at the current on-chain price.
    pub keeper: Signer<'info>,
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [MARKET_SEED, &[market.index]], bump = market.bump, address = position.market)]
    pub market: Account<'info, Market>,
    /// CHECK: receives the position's rent; constrained to the position owner.
    #[account(mut, address = position.owner)]
    pub owner: UncheckedAccount<'info>,
    #[account(
        mut,
        seeds = [PROFILE_SEED, position.owner.as_ref()],
        bump = profile.bump,
        constraint = profile.owner == position.owner @ CluesolError::Unauthorized
    )]
    pub profile: Account<'info, RiskProfile>,
    #[account(
        mut,
        close = owner,
        seeds = [POSITION_SEED, position.owner.as_ref(), &position.id.to_le_bytes()],
        bump = position.bump
    )]
    pub position: Account<'info, Position>,
}

/// Executes at the current oracle price, not at the stop price: a stop is a
/// trigger, and gaps between oracle updates mean fills can be worse than the stop.
pub fn execute_trigger(ctx: Context<ExecuteTrigger>) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let price = fresh_price(&ctx.accounts.market, now)?;
    let pos = (*ctx.accounts.position).clone();
    let side = Side::from_u8(pos.side).ok_or(CluesolError::InvalidSide)?;
    let reason = match risk::check_trigger(side, price, pos.stop_price, pos.take_profit_price, pos.liq_price) {
        Trigger::None => return err!(CluesolError::TriggerNotMet),
        Trigger::StopLoss => REASON_STOP_LOSS,
        Trigger::TakeProfit => REASON_TAKE_PROFIT,
        Trigger::Liquidation => REASON_LIQUIDATION,
    };
    let key = ctx.accounts.position.key();
    let keeper = ctx.accounts.keeper.key();
    settle_position(
        &mut ctx.accounts.config,
        &mut ctx.accounts.market,
        &mut ctx.accounts.profile,
        &pos,
        key,
        price,
        reason,
        keeper,
        now,
    )
}

// --------------------------------------------------------- tighten stop-loss

#[derive(Accounts)]
pub struct UpdateStopLoss<'info> {
    pub owner: Signer<'info>,
    #[account(seeds = [MARKET_SEED, &[market.index]], bump = market.bump, address = position.market)]
    pub market: Account<'info, Market>,
    #[account(
        mut,
        seeds = [PROFILE_SEED, owner.key().as_ref()],
        bump = profile.bump,
        has_one = owner
    )]
    pub profile: Account<'info, RiskProfile>,
    #[account(
        mut,
        has_one = owner,
        seeds = [POSITION_SEED, owner.key().as_ref(), &position.id.to_le_bytes()],
        bump = position.bump
    )]
    pub position: Account<'info, Position>,
}

/// Stops may only move toward reducing risk (up for longs, down for shorts) and
/// must remain on the correct side of the current price. Widening is impossible.
pub fn update_stop_loss(ctx: Context<UpdateStopLoss>, new_stop: u64) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let price = fresh_price(&ctx.accounts.market, now)?;
    let pos = &mut ctx.accounts.position;
    let side = Side::from_u8(pos.side).ok_or(CluesolError::InvalidSide)?;
    let ok = match side {
        Side::Long => {
            new_stop < price && (pos.stop_price == 0 || new_stop > pos.stop_price) && new_stop > pos.liq_price
        }
        Side::Short => {
            new_stop > price && (pos.stop_price == 0 || new_stop < pos.stop_price) && new_stop < pos.liq_price
        }
    };
    require!(ok, CluesolError::StopLossCanOnlyTighten);
    let computed = risk::risk_amount(
        &ctx.accounts.market.params(),
        side,
        pos.size,
        pos.entry_price,
        pos.margin,
        new_stop,
    )
    .map_err(risk_err)?;
    let new_risk = computed.min(pos.risk_amount);
    let profile = &mut ctx.accounts.profile;
    profile.open_risk = profile.open_risk.saturating_sub(pos.risk_amount - new_risk);
    let old = pos.stop_price;
    pos.stop_price = new_stop;
    pos.risk_amount = new_risk;
    emit!(StopLossUpdated {
        owner: pos.owner,
        position: pos.key(),
        old_stop: old,
        new_stop,
        risk_amount: new_risk
    });
    Ok(())
}
