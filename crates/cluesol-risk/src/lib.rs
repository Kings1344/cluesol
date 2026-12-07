//! Cluesol risk engine.
//!
//! Every security-critical number Cluesol enforces is computed here, in plain
//! integer arithmetic with checked operations. The Anchor program calls these
//! functions; the TypeScript package `@cluesol/risk` mirrors them with BigInt and
//! is tested against vectors generated from this crate (see `examples/gen_vectors.rs`).
//!
//! Units
//! - Quote amounts (USDC): micro-USD, 6 decimals (`1_000_000` = $1).
//! - Prices: micro-USD per 1 whole base unit (`150_000_000` = $150.00).
//! - Sizes: base units with 9 decimals (`1_000_000_000` = 1 SOL).
//! - Ratios: basis points, `10_000` = 100% (leverage `50_000` = 5x).
//! - Time: unix seconds (i64).

#![cfg_attr(not(test), no_std)]

pub const PRICE_PRECISION: u128 = 1_000_000;
pub const BASE_PRECISION: u128 = 1_000_000_000;
pub const BPS: u128 = 10_000;
pub const SECONDS_PER_DAY: i64 = 86_400;

/// Hard protocol bounds on user policies.
pub const MAX_POLICY_LEVERAGE_BPS: u32 = 500_000; // 50x
pub const MIN_POLICY_LEVERAGE_BPS: u32 = 10_000; // 1x
pub const MAX_CONSECUTIVE_LOSSES: u8 = 20;
pub const MAX_COOLDOWN_SECS: u32 = 7 * 24 * 3_600;
pub const MAX_LIQ_BUFFER_BPS: u16 = 5_000;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Side {
    Long,
    Short,
}

impl Side {
    pub fn from_u8(v: u8) -> Option<Side> {
        match v {
            0 => Some(Side::Long),
            1 => Some(Side::Short),
            _ => None,
        }
    }
    pub fn as_u8(self) -> u8 {
        match self {
            Side::Long => 0,
            Side::Short => 1,
        }
    }
}

/// Reasons a trade or policy is rejected. The Anchor program maps each one to
/// an `ErrorCode` with a human-readable message.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum RiskError {
    MathOverflow,
    InvalidSize,
    CooldownActive,
    StopLossRequired,
    InvalidStopLoss,
    InvalidTakeProfit,
    InsufficientMargin,
    MaxLeverageExceeded,
    TradeRiskExceeded,
    DailyLossLimitReached,
    DailyRiskExceeded,
    LiquidationSafety,
    InvalidPolicy,
    SlippageExceeded,
}

/// Market / venue parameters that the risk math depends on.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct MarketParams {
    /// Fee charged on open and on close notional.
    pub taker_fee_bps: u16,
    /// Maintenance margin, as a fraction of entry notional.
    pub maint_margin_bps: u16,
    /// Extra adverse-execution allowance added to every risk estimate
    /// (stop-losses are triggers, not guaranteed fills).
    pub slippage_buffer_bps: u16,
    /// Protocol-wide leverage cap for this market, independent of user policy.
    pub max_leverage_bps: u32,
    /// Minimum size increment, in base units (1e-9).
    pub lot_size: u64,
    /// Minimum notional per position (micro-USD).
    pub min_notional: u64,
}

/// A user's trading policy.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Policy {
    pub max_loss_per_trade: u64,
    pub max_leverage_bps: u32,
    pub daily_loss_limit: u64,
    pub max_consecutive_losses: u8,
    pub cooldown_secs: u32,
    pub require_stop_loss: bool,
    pub min_liq_buffer_bps: u16,
}

/// Mutable risk state tracked per user.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Default)]
pub struct RiskState {
    pub daily_realized_pnl: i64,
    pub day_index: i64,
    pub consecutive_losses: u8,
    pub cooldown_until: i64,
    /// Sum of `risk_amount` over currently open positions.
    pub open_risk: u64,
}

/// A proposed order, as submitted by the client. Nothing here is trusted.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct OrderRequest {
    pub side: Side,
    pub size: u64,
    /// Position margin (micro-USD). Opening fee is charged on top of this.
    pub margin: u64,
    /// 0 = no stop-loss.
    pub stop_price: u64,
    /// 0 = no take-profit.
    pub take_profit_price: u64,
}

/// Everything the program stores about a validated position.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct TradeQuote {
    pub entry_price: u64,
    pub notional: u64,
    pub open_fee: u64,
    pub maint_margin: u64,
    pub liq_price: u64,
    /// Estimated worst-case loss used for every rule (price loss to stop + fees + slippage allowance,
    /// or the whole margin + fee when there is no stop).
    pub risk_amount: u64,
    pub leverage_bps: u64,
}

// ---------------------------------------------------------------- arithmetic

#[inline]
fn mul_div_floor(a: u128, b: u128, d: u128) -> Result<u128, RiskError> {
    if d == 0 {
        return Err(RiskError::MathOverflow);
    }
    a.checked_mul(b).ok_or(RiskError::MathOverflow).map(|x| x / d)
}

#[inline]
fn mul_div_ceil(a: u128, b: u128, d: u128) -> Result<u128, RiskError> {
    if d == 0 {
        return Err(RiskError::MathOverflow);
    }
    let p = a.checked_mul(b).ok_or(RiskError::MathOverflow)?;
    Ok(p / d + if p % d == 0 { 0 } else { 1 })
}

#[inline]
fn to_u64(x: u128) -> Result<u64, RiskError> {
    u64::try_from(x).map_err(|_| RiskError::MathOverflow)
}

/// Notional value in micro-USD (floored).
pub fn notional(size: u64, price: u64) -> Result<u64, RiskError> {
    to_u64(mul_div_floor(size as u128, price as u128, BASE_PRECISION)?)
}

/// Fee in micro-USD (rounded up, in the protocol's favour).
pub fn fee(notional: u64, fee_bps: u16) -> Result<u64, RiskError> {
    to_u64(mul_div_ceil(notional as u128, fee_bps as u128, BPS)?)
}

/// Signed PnL of a position moved from `entry` to `exit`, before fees.
/// Losses are rounded away from zero (conservative).
pub fn price_pnl(side: Side, size: u64, entry: u64, exit: u64) -> Result<i64, RiskError> {
    let (up, diff) = if exit >= entry {
        (true, exit - entry)
    } else {
        (false, entry - exit)
    };
    let gain = match side {
        Side::Long => up,
        Side::Short => !up,
    };
    let mag = if gain {
        mul_div_floor(size as u128, diff as u128, BASE_PRECISION)?
    } else {
        mul_div_ceil(size as u128, diff as u128, BASE_PRECISION)?
    };
    let mag = i64::try_from(mag).map_err(|_| RiskError::MathOverflow)?;
    Ok(if gain { mag } else { -mag })
}

/// Isolated-margin liquidation price: the price at which
/// `margin + pnl == maint_margin` (fees excluded). Rounded toward the entry (conservative).
pub fn liquidation_price(side: Side, size: u64, entry: u64, margin: u64, maint_margin: u64) -> Result<u64, RiskError> {
    if size == 0 {
        return Err(RiskError::InvalidSize);
    }
    if margin <= maint_margin {
        return Err(RiskError::InsufficientMargin);
    }
    let cushion = (margin - maint_margin) as u128;
    match side {
        Side::Long => {
            let dist = mul_div_floor(cushion, BASE_PRECISION, size as u128)?;
            Ok(to_u64((entry as u128).saturating_sub(dist))?)
        }
        Side::Short => {
            let dist = mul_div_floor(cushion, BASE_PRECISION, size as u128)?;
            to_u64((entry as u128).checked_add(dist).ok_or(RiskError::MathOverflow)?)
        }
    }
}

/// Estimated worst-case loss for an order (micro-USD).
pub fn risk_amount(
    m: &MarketParams,
    _side: Side,
    size: u64,
    entry: u64,
    margin: u64,
    stop: u64,
) -> Result<u64, RiskError> {
    let n = notional(size, entry)?;
    let open_fee = fee(n, m.taker_fee_bps)?;
    if stop == 0 {
        // No stop: you can lose the entire margin plus the fee you already paid.
        return margin.checked_add(open_fee).ok_or(RiskError::MathOverflow);
    }
    let diff = if stop > entry { stop - entry } else { entry - stop };
    let price_loss = to_u64(mul_div_ceil(size as u128, diff as u128, BASE_PRECISION)?)?;
    let close_fee = fee(notional(size, stop)?, m.taker_fee_bps)?;
    let slip = to_u64(mul_div_ceil(n as u128, m.slippage_buffer_bps as u128, BPS)?)?;
    let total = (price_loss as u128) + (open_fee as u128) + (close_fee as u128) + (slip as u128);
    // A stop can never lose more than the margin is worth, but we deliberately do
    // not cap it: a stop that would sit past liquidation is rejected separately.
    to_u64(total)
}

// ----------------------------------------------------------------- policy

pub fn validate_policy(p: &Policy, market_cap_bps: u32) -> Result<(), RiskError> {
    let ok = p.max_loss_per_trade > 0
        && p.max_leverage_bps >= MIN_POLICY_LEVERAGE_BPS
        && p.max_leverage_bps <= MAX_POLICY_LEVERAGE_BPS
        && p.max_leverage_bps <= market_cap_bps.max(MIN_POLICY_LEVERAGE_BPS)
        && p.daily_loss_limit >= p.max_loss_per_trade
        && p.max_consecutive_losses >= 1
        && p.max_consecutive_losses <= MAX_CONSECUTIVE_LOSSES
        && p.cooldown_secs <= MAX_COOLDOWN_SECS
        && p.min_liq_buffer_bps <= MAX_LIQ_BUFFER_BPS;
    if ok {
        Ok(())
    } else {
        Err(RiskError::InvalidPolicy)
    }
}

/// True if `new` permits anything `old` did not. Loosening changes are time-locked
/// so a trader cannot raise limits in the heat of the moment.
pub fn is_loosening(old: &Policy, new: &Policy) -> bool {
    new.max_loss_per_trade > old.max_loss_per_trade
        || new.max_leverage_bps > old.max_leverage_bps
        || new.daily_loss_limit > old.daily_loss_limit
        || new.max_consecutive_losses > old.max_consecutive_losses
        || new.cooldown_secs < old.cooldown_secs
        || (old.require_stop_loss && !new.require_stop_loss)
        || new.min_liq_buffer_bps < old.min_liq_buffer_bps
}

// ------------------------------------------------------------ risk state

pub fn day_index(now: i64) -> i64 {
    now.div_euclid(SECONDS_PER_DAY)
}

/// Resets the daily PnL window when the UTC day changes.
pub fn roll_day(s: &mut RiskState, now: i64) {
    let today = day_index(now);
    if today != s.day_index {
        s.day_index = today;
        s.daily_realized_pnl = 0;
    }
}

pub fn cooldown_remaining(s: &RiskState, now: i64) -> i64 {
    if s.cooldown_until > now {
        s.cooldown_until - now
    } else {
        0
    }
}

/// Realized loss so far today, as a positive number.
pub fn loss_today(s: &RiskState) -> u64 {
    if s.daily_realized_pnl < 0 {
        s.daily_realized_pnl.unsigned_abs()
    } else {
        0
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct CloseOutcome {
    pub loss_recorded: bool,
    pub cooldown_activated: bool,
}

/// Records a closed position's realized PnL (after all fees).
pub fn record_close(
    s: &mut RiskState,
    p: &Policy,
    position_risk: u64,
    realized_pnl: i64,
    now: i64,
) -> Result<CloseOutcome, RiskError> {
    roll_day(s, now);
    s.daily_realized_pnl = s
        .daily_realized_pnl
        .checked_add(realized_pnl)
        .ok_or(RiskError::MathOverflow)?;
    s.open_risk = s.open_risk.saturating_sub(position_risk);
    let mut out = CloseOutcome {
        loss_recorded: false,
        cooldown_activated: false,
    };
    if realized_pnl < 0 {
        out.loss_recorded = true;
        s.consecutive_losses = s.consecutive_losses.saturating_add(1);
        if s.consecutive_losses >= p.max_consecutive_losses {
            s.cooldown_until = now.checked_add(p.cooldown_secs as i64).ok_or(RiskError::MathOverflow)?;
            s.consecutive_losses = 0;
            out.cooldown_activated = true;
        }
    } else {
        s.consecutive_losses = 0;
    }
    Ok(out)
}

// ------------------------------------------------------------- validation

/// Validates an order against market rules and the user's policy, in a fixed
/// order so the most important reason is reported first. Does not mutate state.
///
/// The 8 ordered checks: 1 order size, 2 cooldown, 3 stop-loss, 4 take-profit side,
/// 5 margin and leverage, 6 max loss per trade, 7 daily loss, 8 liquidation buffer.
/// Checks 2, 3, 5, 6, 7 and 8 enforce the six risk controls; 1 and 4 check order validity.
pub fn validate_order(
    m: &MarketParams,
    p: &Policy,
    s: &RiskState,
    o: &OrderRequest,
    oracle_price: u64,
    now: i64,
) -> Result<TradeQuote, RiskError> {
    // Roll the day on a copy so stale losses from yesterday don't block today.
    let mut s = *s;
    roll_day(&mut s, now);

    if oracle_price == 0 || o.size == 0 || (m.lot_size > 0 && o.size % m.lot_size != 0) {
        return Err(RiskError::InvalidSize);
    }
    let entry = oracle_price;
    let n = notional(o.size, entry)?;
    if n < m.min_notional || n == 0 {
        return Err(RiskError::InvalidSize);
    }

    // 1. Cooldown beats everything: no new risk while cooling down.
    if cooldown_remaining(&s, now) > 0 {
        return Err(RiskError::CooldownActive);
    }

    // 2. Stop-loss presence and direction.
    if o.stop_price == 0 {
        if p.require_stop_loss {
            return Err(RiskError::StopLossRequired);
        }
    } else {
        let valid = match o.side {
            Side::Long => o.stop_price < entry,
            Side::Short => o.stop_price > entry,
        };
        if !valid {
            return Err(RiskError::InvalidStopLoss);
        }
    }
    if o.take_profit_price != 0 {
        let valid = match o.side {
            Side::Long => o.take_profit_price > entry,
            Side::Short => o.take_profit_price < entry,
        };
        if !valid {
            return Err(RiskError::InvalidTakeProfit);
        }
    }

    // 3. Margin and leverage.
    let maint = fee(n, m.maint_margin_bps)?; // ceil(n * mmr)
    if o.margin <= maint {
        return Err(RiskError::InsufficientMargin);
    }
    let leverage_bps = to_u64(mul_div_ceil(n as u128, BPS, o.margin as u128)?)?;
    if leverage_bps > p.max_leverage_bps as u64 || leverage_bps > m.max_leverage_bps as u64 {
        return Err(RiskError::MaxLeverageExceeded);
    }

    // 4. Per-trade risk.
    let risk = risk_amount(m, o.side, o.size, entry, o.margin, o.stop_price)?;
    if risk > p.max_loss_per_trade {
        return Err(RiskError::TradeRiskExceeded);
    }

    // 5. Daily limit, counting realized losses and risk already open.
    let lost = loss_today(&s);
    if lost >= p.daily_loss_limit {
        return Err(RiskError::DailyLossLimitReached);
    }
    let committed = (lost as u128) + (s.open_risk as u128) + (risk as u128);
    if committed > p.daily_loss_limit as u128 {
        return Err(RiskError::DailyRiskExceeded);
    }

    // 6. Liquidation must sit safely beyond the stop.
    let liq = liquidation_price(o.side, o.size, entry, o.margin, maint)?;
    if o.stop_price != 0 {
        let buffer = to_u64(mul_div_ceil(entry as u128, p.min_liq_buffer_bps as u128, BPS)?)?;
        let safe = match o.side {
            Side::Long => o.stop_price >= liq && o.stop_price - liq >= buffer,
            Side::Short => liq >= o.stop_price && liq - o.stop_price >= buffer,
        };
        if !safe {
            return Err(RiskError::LiquidationSafety);
        }
    }

    Ok(TradeQuote {
        entry_price: entry,
        notional: n,
        open_fee: fee(n, m.taker_fee_bps)?,
        maint_margin: maint,
        liq_price: liq,
        risk_amount: risk,
        leverage_bps,
    })
}

/// Slippage guard for market orders: longs pay at most `acceptable`, shorts receive at least it.
pub fn check_acceptable_price(side: Side, oracle_price: u64, acceptable: u64) -> Result<(), RiskError> {
    if acceptable == 0 {
        return Ok(());
    }
    let ok = match side {
        Side::Long => oracle_price <= acceptable,
        Side::Short => oracle_price >= acceptable,
    };
    if ok {
        Ok(())
    } else {
        Err(RiskError::SlippageExceeded)
    }
}

// ------------------------------------------------------------------ sizing

/// Risk-first sizing: given how much the trader is willing to lose and where
/// the stop is, compute the largest lot-aligned size whose risk fits the
/// budget, and the smallest margin that satisfies leverage and liquidation
/// buffer rules. The result is then run through `validate_order` by callers.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct SizingResult {
    pub size: u64,
    pub margin: u64,
}

pub fn size_for_risk(
    m: &MarketParams,
    p: &Policy,
    side: Side,
    entry: u64,
    stop: u64,
    risk_budget: u64,
) -> Result<SizingResult, RiskError> {
    if entry == 0 || stop == 0 || risk_budget == 0 {
        return Err(RiskError::InvalidSize);
    }
    let valid = match side {
        Side::Long => stop < entry,
        Side::Short => stop > entry,
    };
    if !valid {
        return Err(RiskError::InvalidStopLoss);
    }
    let lot = m.lot_size.max(1) as u128;
    let diff = if stop > entry { stop - entry } else { entry - stop } as u128;
    // Per-1-base-unit cost (scaled by BASE_PRECISION): price move + open fee + close fee + slippage.
    let per_unit = diff * BPS
        + (entry as u128) * (m.taker_fee_bps as u128)
        + (stop as u128) * (m.taker_fee_bps as u128)
        + (entry as u128) * (m.slippage_buffer_bps as u128);
    // size = budget * BASE * BPS / per_unit
    let raw = mul_div_floor(risk_budget as u128, BASE_PRECISION * BPS, per_unit)?;
    let mut size = (raw / lot) * lot;
    // Rounding (ceil fees) can push risk a hair over budget; step down until it fits.
    let mut guard = 0u32;
    while size > 0 {
        // margin does not affect risk when a stop is set
        let r = risk_amount(m, side, to_u64(size)?, entry, 1, stop)?;
        if r <= risk_budget {
            break;
        }
        size -= lot;
        guard += 1;
        if guard > 10_000 {
            return Err(RiskError::MathOverflow);
        }
    }
    if size == 0 {
        return Err(RiskError::InvalidSize);
    }
    let size = to_u64(size)?;
    let n = notional(size, entry)? as u128;
    let maint = fee(to_u64(n)?, m.maint_margin_bps)? as u128;
    let cap = (p.max_leverage_bps.min(m.max_leverage_bps)) as u128;
    // Leverage floor on margin.
    let by_leverage = mul_div_ceil(n, BPS, cap)?;
    // Liquidation buffer: liq must be at least `buffer` beyond the stop.
    let buffer = mul_div_ceil(entry as u128, p.min_liq_buffer_bps as u128, BPS)?;
    let liq_distance = diff + buffer; // distance from entry the liq price must be at least
                                      // margin - maint >= size * liq_distance / BASE  (+1 for floor in liquidation_price)
    let by_buffer = maint + mul_div_ceil(size as u128, liq_distance, BASE_PRECISION)? + 1;
    let margin = by_leverage.max(by_buffer).max(maint + 1);
    Ok(SizingResult {
        size,
        margin: to_u64(margin)?,
    })
}

/// Settlement of a closed position: returns (payout to user's free collateral, realized pnl after all fees, close fee).
/// Payout is floored at zero; any shortfall is bad debt absorbed by the house pool.
pub fn settle(
    m: &MarketParams,
    side: Side,
    size: u64,
    entry: u64,
    exit: u64,
    margin: u64,
    open_fee: u64,
) -> Result<(u64, i64, u64), RiskError> {
    let pnl = price_pnl(side, size, entry, exit)?;
    let close_fee = fee(notional(size, exit)?, m.taker_fee_bps)?;
    let equity = (margin as i128) + (pnl as i128) - (close_fee as i128);
    let payout = if equity > 0 { to_u64(equity as u128)? } else { 0 };
    let realized = (pnl as i128) - (close_fee as i128) - (open_fee as i128);
    let realized = i64::try_from(realized).map_err(|_| RiskError::MathOverflow)?;
    Ok((payout, realized, close_fee))
}

/// Trigger checks used by the keeper instruction.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Trigger {
    None,
    StopLoss,
    TakeProfit,
    Liquidation,
}

pub fn check_trigger(side: Side, price: u64, stop: u64, take_profit: u64, liq: u64) -> Trigger {
    match side {
        Side::Long => {
            if price <= liq {
                Trigger::Liquidation
            } else if stop != 0 && price <= stop {
                Trigger::StopLoss
            } else if take_profit != 0 && price >= take_profit {
                Trigger::TakeProfit
            } else {
                Trigger::None
            }
        }
        Side::Short => {
            if price >= liq {
                Trigger::Liquidation
            } else if stop != 0 && price >= stop {
                Trigger::StopLoss
            } else if take_profit != 0 && price <= take_profit {
                Trigger::TakeProfit
            } else {
                Trigger::None
            }
        }
    }
}

#[cfg(test)]
mod tests;
