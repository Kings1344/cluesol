use super::*;

const USD: u64 = 1_000_000;
const SOL: u64 = 1_000_000_000;

fn market() -> MarketParams {
    MarketParams {
        taker_fee_bps: 5,
        maint_margin_bps: 500,
        slippage_buffer_bps: 10,
        max_leverage_bps: 200_000,
        lot_size: 1_000_000,
        min_notional: USD,
    }
}

/// The hackathon demo policy.
fn demo_policy() -> Policy {
    Policy {
        max_loss_per_trade: 10 * USD,
        max_leverage_bps: 50_000,
        daily_loss_limit: 30 * USD,
        max_consecutive_losses: 2,
        cooldown_secs: 1_800,
        require_stop_loss: true,
        min_liq_buffer_bps: 100,
    }
}

const NOW: i64 = 1_790_000_000;

fn valid_long() -> OrderRequest {
    let s = size_for_risk(&market(), &demo_policy(), Side::Long, 150 * USD, 147 * USD, 10 * USD).unwrap();
    OrderRequest {
        side: Side::Long,
        size: s.size,
        margin: s.margin,
        stop_price: 147 * USD,
        take_profit_price: 156 * USD,
    }
}

#[test]
fn sizing_produces_a_valid_order_within_budget() {
    let o = valid_long();
    let q = validate_order(&market(), &demo_policy(), &RiskState::default(), &o, 150 * USD, NOW).unwrap();
    assert!(q.risk_amount <= 10 * USD, "risk {}", q.risk_amount);
    assert!(
        q.risk_amount > 9 * USD,
        "sizing should use most of the budget, got {}",
        q.risk_amount
    );
    assert!(q.leverage_bps <= 50_000);
    assert!(q.liq_price < 147 * USD);
    assert_eq!(o.size % market().lot_size, 0);
}

#[test]
fn sizing_short_is_symmetric_and_valid() {
    let s = size_for_risk(&market(), &demo_policy(), Side::Short, 150 * USD, 153 * USD, 10 * USD).unwrap();
    let o = OrderRequest {
        side: Side::Short,
        size: s.size,
        margin: s.margin,
        stop_price: 153 * USD,
        take_profit_price: 140 * USD,
    };
    let q = validate_order(&market(), &demo_policy(), &RiskState::default(), &o, 150 * USD, NOW).unwrap();
    assert!(q.liq_price > 153 * USD);
    assert!(q.risk_amount <= 10 * USD);
}

#[test]
fn tight_stop_sizing_is_bound_by_buffer_not_leverage() {
    // A wide stop (10%) with high leverage allowance: buffer rule decides margin.
    let mut p = demo_policy();
    p.max_leverage_bps = 200_000;
    let s = size_for_risk(&market(), &p, Side::Long, 150 * USD, 135 * USD, 10 * USD).unwrap();
    let o = OrderRequest {
        side: Side::Long,
        size: s.size,
        margin: s.margin,
        stop_price: 135 * USD,
        take_profit_price: 0,
    };
    let q = validate_order(&market(), &p, &RiskState::default(), &o, 150 * USD, NOW).unwrap();
    let buffer = 150 * USD / 100;
    assert!(135 * USD - q.liq_price >= buffer);
}

#[test]
fn rejects_missing_stop_when_required() {
    let mut o = valid_long();
    o.stop_price = 0;
    assert_eq!(
        validate_order(&market(), &demo_policy(), &RiskState::default(), &o, 150 * USD, NOW),
        Err(RiskError::StopLossRequired)
    );
}

#[test]
fn rejects_stop_on_wrong_side() {
    let mut o = valid_long();
    o.stop_price = 151 * USD;
    assert_eq!(
        validate_order(&market(), &demo_policy(), &RiskState::default(), &o, 150 * USD, NOW),
        Err(RiskError::InvalidStopLoss)
    );
    o.stop_price = 150 * USD; // equal to entry is also invalid
    assert_eq!(
        validate_order(&market(), &demo_policy(), &RiskState::default(), &o, 150 * USD, NOW),
        Err(RiskError::InvalidStopLoss)
    );
}

#[test]
fn rejects_take_profit_on_wrong_side() {
    let mut o = valid_long();
    o.take_profit_price = 149 * USD;
    assert_eq!(
        validate_order(&market(), &demo_policy(), &RiskState::default(), &o, 150 * USD, NOW),
        Err(RiskError::InvalidTakeProfit)
    );
}

#[test]
fn rejects_leverage_above_policy() {
    let mut o = valid_long();
    let n = notional(o.size, 150 * USD).unwrap();
    o.margin = n / 10; // 10x
    assert_eq!(
        validate_order(&market(), &demo_policy(), &RiskState::default(), &o, 150 * USD, NOW),
        Err(RiskError::MaxLeverageExceeded)
    );
}

#[test]
fn rejects_risk_above_per_trade_limit() {
    let mut o = valid_long();
    o.size *= 2;
    o.margin *= 2;
    assert_eq!(
        validate_order(&market(), &demo_policy(), &RiskState::default(), &o, 150 * USD, NOW),
        Err(RiskError::TradeRiskExceeded)
    );
}

#[test]
fn rejects_when_no_stop_and_margin_exceeds_max_loss() {
    let mut p = demo_policy();
    p.require_stop_loss = false;
    let o = OrderRequest {
        side: Side::Long,
        size: SOL,
        margin: 40 * USD,
        stop_price: 0,
        take_profit_price: 0,
    };
    assert_eq!(
        validate_order(&market(), &p, &RiskState::default(), &o, 150 * USD, NOW),
        Err(RiskError::TradeRiskExceeded)
    );
}

#[test]
fn rejects_insufficient_margin() {
    let mut o = valid_long();
    o.margin = notional(o.size, 150 * USD).unwrap() * 5 / 100; // exactly maintenance
    assert_eq!(
        validate_order(&market(), &demo_policy(), &RiskState::default(), &o, 150 * USD, NOW),
        Err(RiskError::InsufficientMargin)
    );
}

#[test]
fn rejects_stop_too_close_to_liquidation() {
    // 5x leverage, stop 18% below entry: liq (~16% below at 5x with 5% mmr) is above the stop.
    let mut p = demo_policy();
    p.max_loss_per_trade = 1_000 * USD;
    p.daily_loss_limit = 1_000 * USD;
    let size = SOL;
    let margin = notional(size, 150 * USD).unwrap() / 5;
    let o = OrderRequest {
        side: Side::Long,
        size,
        margin,
        stop_price: 123 * USD,
        take_profit_price: 0,
    };
    assert_eq!(
        validate_order(&market(), &p, &RiskState::default(), &o, 150 * USD, NOW),
        Err(RiskError::LiquidationSafety)
    );
}

#[test]
fn rejects_during_cooldown_before_any_other_rule() {
    let mut s = RiskState::default();
    s.cooldown_until = NOW + 1_800;
    let mut o = valid_long();
    o.margin = notional(o.size, 150 * USD).unwrap() / 10; // also a 10x violation
    assert_eq!(
        validate_order(&market(), &demo_policy(), &s, &o, 150 * USD, NOW),
        Err(RiskError::CooldownActive)
    );
    assert_eq!(cooldown_remaining(&s, NOW), 1_800);
}

#[test]
fn allows_after_cooldown_expires_but_still_enforces_leverage() {
    let mut s = RiskState::default();
    s.cooldown_until = NOW;
    let o = valid_long();
    assert!(validate_order(&market(), &demo_policy(), &s, &o, 150 * USD, NOW).is_ok());
    let mut o10 = o;
    o10.margin = notional(o.size, 150 * USD).unwrap() / 10;
    assert_eq!(
        validate_order(&market(), &demo_policy(), &s, &o10, 150 * USD, NOW),
        Err(RiskError::MaxLeverageExceeded)
    );
}

#[test]
fn daily_limit_counts_realized_and_open_risk() {
    let mut s = RiskState {
        day_index: day_index(NOW),
        daily_realized_pnl: -(25 * USD as i64),
        ..Default::default()
    };
    let o = valid_long();
    assert_eq!(
        validate_order(&market(), &demo_policy(), &s, &o, 150 * USD, NOW),
        Err(RiskError::DailyRiskExceeded)
    );
    s.daily_realized_pnl = -(30 * USD as i64);
    assert_eq!(
        validate_order(&market(), &demo_policy(), &s, &o, 150 * USD, NOW),
        Err(RiskError::DailyLossLimitReached)
    );
    // open risk alone
    let s2 = RiskState {
        day_index: day_index(NOW),
        open_risk: 25 * USD,
        ..Default::default()
    };
    assert_eq!(
        validate_order(&market(), &demo_policy(), &s2, &o, 150 * USD, NOW),
        Err(RiskError::DailyRiskExceeded)
    );
}

#[test]
fn daily_window_resets_next_utc_day() {
    let s = RiskState {
        day_index: day_index(NOW) - 1,
        daily_realized_pnl: -(30 * USD as i64),
        ..Default::default()
    };
    assert!(validate_order(&market(), &demo_policy(), &s, &valid_long(), 150 * USD, NOW).is_ok());
}

#[test]
fn two_losses_activate_cooldown_and_reset_streak() {
    let p = demo_policy();
    let mut s = RiskState::default();
    let o1 = record_close(&mut s, &p, 10 * USD, -(9 * USD as i64), NOW).unwrap();
    assert!(o1.loss_recorded && !o1.cooldown_activated);
    assert_eq!(s.consecutive_losses, 1);
    let o2 = record_close(&mut s, &p, 10 * USD, -(9 * USD as i64), NOW + 60).unwrap();
    assert!(o2.cooldown_activated);
    assert_eq!(s.cooldown_until, NOW + 60 + 1_800);
    assert_eq!(s.consecutive_losses, 0);
    assert_eq!(s.daily_realized_pnl, -(18 * USD as i64));
}

#[test]
fn a_win_resets_the_streak() {
    let p = demo_policy();
    let mut s = RiskState::default();
    record_close(&mut s, &p, 0, -(USD as i64), NOW).unwrap();
    record_close(&mut s, &p, 0, USD as i64, NOW).unwrap();
    assert_eq!(s.consecutive_losses, 0);
    let o = record_close(&mut s, &p, 0, -(USD as i64), NOW).unwrap();
    assert!(!o.cooldown_activated);
}

#[test]
fn loosening_detection() {
    let a = demo_policy();
    let mut b = a;
    b.max_leverage_bps = 40_000;
    assert!(!is_loosening(&a, &b));
    b.max_leverage_bps = 100_000;
    assert!(is_loosening(&a, &b));
    let mut c = a;
    c.require_stop_loss = false;
    assert!(is_loosening(&a, &c));
    let mut d = a;
    d.cooldown_secs = 60;
    assert!(is_loosening(&a, &d));
}

#[test]
fn policy_bounds() {
    let mut p = demo_policy();
    assert!(validate_policy(&p, 200_000).is_ok());
    p.daily_loss_limit = 5 * USD; // below per-trade
    assert_eq!(validate_policy(&p, 200_000), Err(RiskError::InvalidPolicy));
    let mut q = demo_policy();
    q.max_leverage_bps = 300_000; // above market cap
    assert_eq!(validate_policy(&q, 200_000), Err(RiskError::InvalidPolicy));
    let mut r = demo_policy();
    r.max_consecutive_losses = 0;
    assert_eq!(validate_policy(&r, 200_000), Err(RiskError::InvalidPolicy));
}

#[test]
fn settle_loss_and_profit() {
    let m = market();
    let o = valid_long();
    let q = validate_order(&m, &demo_policy(), &RiskState::default(), &o, 150 * USD, NOW).unwrap();
    // exit exactly at the stop: realized loss must be within the quoted risk (risk includes slippage allowance)
    let (payout, realized, _) = settle(&m, Side::Long, o.size, 150 * USD, 147 * USD, o.margin, q.open_fee).unwrap();
    assert!(realized < 0 && realized.unsigned_abs() <= q.risk_amount);
    assert!(payout < o.margin);
    let (payout2, realized2, _) = settle(&m, Side::Long, o.size, 150 * USD, 156 * USD, o.margin, q.open_fee).unwrap();
    assert!(realized2 > 0 && payout2 > o.margin);
}

#[test]
fn settle_floors_payout_at_zero_on_gap() {
    let m = market();
    let (payout, realized, _) = settle(&m, Side::Long, SOL, 150 * USD, 50 * USD, 30 * USD, 0).unwrap();
    assert_eq!(payout, 0);
    assert!(realized < -(30 * USD as i64));
}

#[test]
fn triggers() {
    assert_eq!(
        check_trigger(Side::Long, 146 * USD, 147 * USD, 156 * USD, 120 * USD),
        Trigger::StopLoss
    );
    assert_eq!(
        check_trigger(Side::Long, 157 * USD, 147 * USD, 156 * USD, 120 * USD),
        Trigger::TakeProfit
    );
    assert_eq!(
        check_trigger(Side::Long, 119 * USD, 147 * USD, 156 * USD, 120 * USD),
        Trigger::Liquidation
    );
    assert_eq!(
        check_trigger(Side::Long, 150 * USD, 147 * USD, 156 * USD, 120 * USD),
        Trigger::None
    );
    assert_eq!(
        check_trigger(Side::Short, 154 * USD, 153 * USD, 140 * USD, 180 * USD),
        Trigger::StopLoss
    );
    assert_eq!(
        check_trigger(Side::Short, 139 * USD, 153 * USD, 140 * USD, 180 * USD),
        Trigger::TakeProfit
    );
}

#[test]
fn rejects_unaligned_and_zero_size() {
    let mut o = valid_long();
    o.size += 1;
    assert_eq!(
        validate_order(&market(), &demo_policy(), &RiskState::default(), &o, 150 * USD, NOW),
        Err(RiskError::InvalidSize)
    );
    o.size = 0;
    assert_eq!(
        validate_order(&market(), &demo_policy(), &RiskState::default(), &o, 150 * USD, NOW),
        Err(RiskError::InvalidSize)
    );
}

#[test]
fn overflow_is_an_error_not_a_panic() {
    let o = OrderRequest {
        side: Side::Long,
        size: u64::MAX - (u64::MAX % 1_000_000),
        margin: u64::MAX,
        stop_price: 1,
        take_profit_price: 0,
    };
    let r = validate_order(&market(), &demo_policy(), &RiskState::default(), &o, u64::MAX, NOW);
    assert!(r.is_err());
}

#[test]
fn slippage_guard() {
    assert!(check_acceptable_price(Side::Long, 150 * USD, 151 * USD).is_ok());
    assert_eq!(
        check_acceptable_price(Side::Long, 152 * USD, 151 * USD),
        Err(RiskError::SlippageExceeded)
    );
    assert!(check_acceptable_price(Side::Short, 150 * USD, 149 * USD).is_ok());
    assert_eq!(
        check_acceptable_price(Side::Short, 148 * USD, 149 * USD),
        Err(RiskError::SlippageExceeded)
    );
}
