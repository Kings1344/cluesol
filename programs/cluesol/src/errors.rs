use anchor_lang::prelude::*;
use cluesol_risk::RiskError;

#[error_code]
pub enum CluesolError {
    // ---- risk rule violations (mirrors cluesol_risk::RiskError) ----
    #[msg("CLUESOL TRADE REJECTED: Arithmetic overflow.")]
    MathOverflow,
    #[msg("CLUESOL TRADE REJECTED: Invalid position size.")]
    InvalidSize,
    #[msg("CLUESOL TRADE REJECTED: Cooldown active.")]
    CooldownActive,
    #[msg("CLUESOL TRADE REJECTED: Stop-loss required.")]
    StopLossRequired,
    #[msg("CLUESOL TRADE REJECTED: Stop-loss is on the wrong side of entry.")]
    InvalidStopLoss,
    #[msg("CLUESOL TRADE REJECTED: Take-profit is on the wrong side of entry.")]
    InvalidTakeProfit,
    #[msg("CLUESOL TRADE REJECTED: Margin does not cover the maintenance requirement.")]
    InsufficientMargin,
    #[msg("CLUESOL TRADE REJECTED: Maximum leverage exceeded.")]
    MaxLeverageExceeded,
    #[msg("CLUESOL TRADE REJECTED: Trade risk exceeds your configured limit.")]
    TradeRiskExceeded,
    #[msg("CLUESOL TRADE REJECTED: Daily loss limit reached.")]
    DailyLossLimitReached,
    #[msg("CLUESOL TRADE REJECTED: Trade risk exceeds your remaining daily loss allowance.")]
    DailyRiskExceeded,
    #[msg("CLUESOL TRADE REJECTED: Liquidation safety requirement not satisfied.")]
    LiquidationSafety,
    #[msg("Invalid risk policy.")]
    InvalidPolicy,
    #[msg("CLUESOL TRADE REJECTED: Price moved beyond your acceptable price.")]
    SlippageExceeded,

    // ---- protocol / account errors ----
    #[msg("Protocol is paused.")]
    Paused,
    #[msg("Market is not active.")]
    MarketInactive,
    #[msg("Oracle price is stale.")]
    StalePrice,
    #[msg("Invalid side.")]
    InvalidSide,
    #[msg("Insufficient free collateral.")]
    InsufficientCollateral,
    #[msg("Insufficient house liquidity.")]
    InsufficientHouseLiquidity,
    #[msg("No trigger condition is met for this position.")]
    TriggerNotMet,
    #[msg("Stop-loss can only be moved to reduce risk.")]
    StopLossCanOnlyTighten,
    #[msg("No pending policy.")]
    NoPendingPolicy,
    #[msg("Pending policy is still time-locked.")]
    PolicyTimelocked,
    #[msg("Invalid market parameters.")]
    InvalidMarketParams,
    #[msg("Invalid amount.")]
    InvalidAmount,
    #[msg("Unauthorized.")]
    Unauthorized,
}

impl From<RiskError> for CluesolError {
    fn from(e: RiskError) -> Self {
        match e {
            RiskError::MathOverflow => CluesolError::MathOverflow,
            RiskError::InvalidSize => CluesolError::InvalidSize,
            RiskError::CooldownActive => CluesolError::CooldownActive,
            RiskError::StopLossRequired => CluesolError::StopLossRequired,
            RiskError::InvalidStopLoss => CluesolError::InvalidStopLoss,
            RiskError::InvalidTakeProfit => CluesolError::InvalidTakeProfit,
            RiskError::InsufficientMargin => CluesolError::InsufficientMargin,
            RiskError::MaxLeverageExceeded => CluesolError::MaxLeverageExceeded,
            RiskError::TradeRiskExceeded => CluesolError::TradeRiskExceeded,
            RiskError::DailyLossLimitReached => CluesolError::DailyLossLimitReached,
            RiskError::DailyRiskExceeded => CluesolError::DailyRiskExceeded,
            RiskError::LiquidationSafety => CluesolError::LiquidationSafety,
            RiskError::InvalidPolicy => CluesolError::InvalidPolicy,
            RiskError::SlippageExceeded => CluesolError::SlippageExceeded,
        }
    }
}

pub fn risk_err(e: RiskError) -> Error {
    CluesolError::from(e).into()
}
