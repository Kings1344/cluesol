use crate::errors::{risk_err, CluesolError};
use crate::events::*;
use crate::state::*;
use anchor_lang::prelude::*;
use anchor_spl::token_interface::{self, Mint, TokenAccount, TokenInterface, TransferChecked};
use cluesol_risk as risk;

/// The strictest leverage cap among markets is not known here, so policies are
/// bounded by the protocol maximum; each order is additionally checked against
/// its market's own cap.
const POLICY_MARKET_CAP_BPS: u32 = risk::MAX_POLICY_LEVERAGE_BPS;

// --------------------------------------------------------- initialize profile

#[derive(Accounts)]
pub struct InitializeProfile<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, Config>,
    /// `init` (not init_if_needed): a profile can be created exactly once per wallet.
    #[account(
        init,
        payer = owner,
        space = 8 + RiskProfile::INIT_SPACE,
        seeds = [PROFILE_SEED, owner.key().as_ref()],
        bump
    )]
    pub profile: Account<'info, RiskProfile>,
    pub system_program: Program<'info, System>,
}

pub fn initialize_profile(ctx: Context<InitializeProfile>, policy: PolicyData) -> Result<()> {
    risk::validate_policy(&policy.into(), POLICY_MARKET_CAP_BPS).map_err(risk_err)?;
    let now = Clock::get()?.unix_timestamp;
    let p = &mut ctx.accounts.profile;
    p.owner = ctx.accounts.owner.key();
    p.policy = policy;
    p.has_pending_policy = false;
    p.pending_policy = policy;
    p.pending_effective_at = 0;
    p.daily_realized_pnl = 0;
    p.day_index = risk::day_index(now);
    p.consecutive_losses = 0;
    p.cooldown_until = 0;
    p.open_risk = 0;
    p.open_positions = 0;
    p.free_collateral = 0;
    p.locked_collateral = 0;
    p.total_realized_pnl = 0;
    p.total_trades = 0;
    p.total_wins = 0;
    p.total_losses = 0;
    p.cooldowns_triggered = 0;
    p.next_position_id = 0;
    p.created_at = now;
    p.updated_at = now;
    p.bump = ctx.bumps.profile;
    emit!(ProfileCreated {
        owner: p.owner,
        policy,
        ts: now
    });
    Ok(())
}

// -------------------------------------------------------------- update policy

#[derive(Accounts)]
pub struct OwnerProfile<'info> {
    pub owner: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(
        mut,
        seeds = [PROFILE_SEED, owner.key().as_ref()],
        bump = profile.bump,
        has_one = owner
    )]
    pub profile: Account<'info, RiskProfile>,
}

/// Tightening changes apply immediately. Any change that loosens a rule is
/// queued behind the protocol timelock, so limits can't be raised mid-tilt
/// (including during a cooldown).
pub fn update_policy(ctx: Context<OwnerProfile>, policy: PolicyData) -> Result<()> {
    risk::validate_policy(&policy.into(), POLICY_MARKET_CAP_BPS).map_err(risk_err)?;
    let now = Clock::get()?.unix_timestamp;
    let timelock = ctx.accounts.config.policy_timelock_secs;
    let p = &mut ctx.accounts.profile;
    let loosening = risk::is_loosening(&p.policy.into(), &policy.into());
    if loosening {
        p.has_pending_policy = true;
        p.pending_policy = policy;
        p.pending_effective_at = now.checked_add(timelock).ok_or(CluesolError::MathOverflow)?;
    } else {
        p.policy = policy;
        p.has_pending_policy = false;
        p.pending_effective_at = 0;
    }
    p.updated_at = now;
    emit!(PolicyUpdated {
        owner: p.owner,
        policy,
        applied_immediately: !loosening,
        effective_at: if loosening { p.pending_effective_at } else { now },
    });
    Ok(())
}

pub fn apply_pending_policy(ctx: Context<OwnerProfile>) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let p = &mut ctx.accounts.profile;
    require!(p.has_pending_policy, CluesolError::NoPendingPolicy);
    require!(now >= p.pending_effective_at, CluesolError::PolicyTimelocked);
    // A pending loosening never shortens a cooldown that is already running.
    p.policy = p.pending_policy;
    p.has_pending_policy = false;
    p.pending_effective_at = 0;
    p.updated_at = now;
    emit!(PolicyUpdated {
        owner: p.owner,
        policy: p.policy,
        applied_immediately: true,
        effective_at: now
    });
    Ok(())
}

pub fn cancel_pending_policy(ctx: Context<OwnerProfile>) -> Result<()> {
    let p = &mut ctx.accounts.profile;
    require!(p.has_pending_policy, CluesolError::NoPendingPolicy);
    p.has_pending_policy = false;
    p.pending_effective_at = 0;
    Ok(())
}

/// Emits the current cooldown state. Callable by anyone, changes nothing but the
/// daily window roll-over.
#[derive(Accounts)]
pub struct CheckCooldown<'info> {
    #[account(mut, seeds = [PROFILE_SEED, profile.owner.as_ref()], bump = profile.bump)]
    pub profile: Account<'info, RiskProfile>,
}

pub fn check_cooldown(ctx: Context<CheckCooldown>) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let p = &mut ctx.accounts.profile;
    let mut s = p.risk_state();
    risk::roll_day(&mut s, now);
    p.set_risk_state(&s);
    let remaining = risk::cooldown_remaining(&s, now);
    emit!(CooldownStatus {
        owner: p.owner,
        active: remaining > 0,
        remaining_secs: remaining,
        consecutive_losses: s.consecutive_losses,
        daily_realized_pnl: s.daily_realized_pnl,
    });
    Ok(())
}

// ------------------------------------------------------------ collateral

#[derive(Accounts)]
pub struct MoveCollateral<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump, has_one = vault, has_one = collateral_mint)]
    pub config: Account<'info, Config>,
    #[account(
        mut,
        seeds = [PROFILE_SEED, owner.key().as_ref()],
        bump = profile.bump,
        has_one = owner
    )]
    pub profile: Account<'info, RiskProfile>,
    #[account(mut)]
    pub vault: InterfaceAccount<'info, TokenAccount>,
    pub collateral_mint: InterfaceAccount<'info, Mint>,
    #[account(mut, token::mint = collateral_mint, token::authority = owner)]
    pub owner_token_account: InterfaceAccount<'info, TokenAccount>,
    pub token_program: Interface<'info, TokenInterface>,
}

pub fn deposit(ctx: Context<MoveCollateral>, amount: u64) -> Result<()> {
    require!(amount > 0, CluesolError::InvalidAmount);
    token_interface::transfer_checked(
        CpiContext::new(
            ctx.accounts.token_program.to_account_info(),
            TransferChecked {
                from: ctx.accounts.owner_token_account.to_account_info(),
                mint: ctx.accounts.collateral_mint.to_account_info(),
                to: ctx.accounts.vault.to_account_info(),
                authority: ctx.accounts.owner.to_account_info(),
            },
        ),
        amount,
        ctx.accounts.collateral_mint.decimals,
    )?;
    let p = &mut ctx.accounts.profile;
    p.free_collateral = p
        .free_collateral
        .checked_add(amount)
        .ok_or(CluesolError::MathOverflow)?;
    let c = &mut ctx.accounts.config;
    c.total_user_collateral = c
        .total_user_collateral
        .checked_add(amount)
        .ok_or(CluesolError::MathOverflow)?;
    emit!(CollateralMoved {
        owner: p.owner,
        deposit: true,
        amount,
        free_collateral: p.free_collateral
    });
    Ok(())
}

/// Withdrawing free collateral reduces risk, so it is always allowed (even during cooldown).
pub fn withdraw(ctx: Context<MoveCollateral>, amount: u64) -> Result<()> {
    require!(amount > 0, CluesolError::InvalidAmount);
    require!(
        amount <= ctx.accounts.profile.free_collateral,
        CluesolError::InsufficientCollateral
    );
    let bump = ctx.accounts.config.bump;
    let seeds: &[&[&[u8]]] = &[&[CONFIG_SEED, &[bump]]];
    token_interface::transfer_checked(
        CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            TransferChecked {
                from: ctx.accounts.vault.to_account_info(),
                mint: ctx.accounts.collateral_mint.to_account_info(),
                to: ctx.accounts.owner_token_account.to_account_info(),
                authority: ctx.accounts.config.to_account_info(),
            },
            seeds,
        ),
        amount,
        ctx.accounts.collateral_mint.decimals,
    )?;
    let p = &mut ctx.accounts.profile;
    p.free_collateral -= amount;
    let c = &mut ctx.accounts.config;
    c.total_user_collateral = c
        .total_user_collateral
        .checked_sub(amount)
        .ok_or(CluesolError::MathOverflow)?;
    emit!(CollateralMoved {
        owner: p.owner,
        deposit: false,
        amount,
        free_collateral: p.free_collateral
    });
    Ok(())
}
