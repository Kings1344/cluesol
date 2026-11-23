use crate::errors::CluesolError;
use crate::events::PriceUpdated;
use crate::state::*;
use anchor_lang::prelude::*;
use anchor_spl::token_interface::{self, Mint, TokenAccount, TokenInterface, TransferChecked};

// ------------------------------------------------------------------ initialize

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(
        init,
        payer = admin,
        space = 8 + Config::INIT_SPACE,
        seeds = [CONFIG_SEED],
        bump
    )]
    pub config: Account<'info, Config>,
    pub collateral_mint: InterfaceAccount<'info, Mint>,
    #[account(
        init,
        payer = admin,
        seeds = [VAULT_SEED],
        bump,
        token::mint = collateral_mint,
        token::authority = config,
        token::token_program = token_program,
    )]
    pub vault: InterfaceAccount<'info, TokenAccount>,
    pub token_program: Interface<'info, TokenInterface>,
    pub system_program: Program<'info, System>,
}

pub fn initialize(ctx: Context<Initialize>, policy_timelock_secs: i64) -> Result<()> {
    require!(policy_timelock_secs >= 0, CluesolError::InvalidAmount);
    require!(
        ctx.accounts.collateral_mint.decimals == 6,
        CluesolError::InvalidMarketParams
    );
    let c = &mut ctx.accounts.config;
    c.admin = ctx.accounts.admin.key();
    c.collateral_mint = ctx.accounts.collateral_mint.key();
    c.collateral_decimals = ctx.accounts.collateral_mint.decimals;
    c.vault = ctx.accounts.vault.key();
    c.policy_timelock_secs = policy_timelock_secs;
    c.house_balance = 0;
    c.total_user_collateral = 0;
    c.paused = false;
    c.bump = ctx.bumps.config;
    c.vault_bump = ctx.bumps.vault;
    Ok(())
}

// --------------------------------------------------------------- create market

#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub struct CreateMarketArgs {
    pub index: u8,
    pub symbol: [u8; 16],
    pub oracle_authority: Pubkey,
    pub is_demo_oracle: bool,
    pub initial_price: u64,
    pub max_price_age_secs: u32,
    pub taker_fee_bps: u16,
    pub maint_margin_bps: u16,
    pub slippage_buffer_bps: u16,
    pub max_leverage_bps: u32,
    pub lot_size: u64,
    pub min_notional: u64,
}

#[derive(Accounts)]
#[instruction(args: CreateMarketArgs)]
pub struct CreateMarket<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = admin)]
    pub config: Account<'info, Config>,
    #[account(
        init,
        payer = admin,
        space = 8 + Market::INIT_SPACE,
        seeds = [MARKET_SEED, &[args.index]],
        bump
    )]
    pub market: Account<'info, Market>,
    pub system_program: Program<'info, System>,
}

pub fn create_market(ctx: Context<CreateMarket>, args: CreateMarketArgs) -> Result<()> {
    // Maintenance margin must be strictly below initial margin at max leverage,
    // otherwise positions at the cap would be born liquidatable.
    require!(
        args.max_leverage_bps >= 10_000 && args.max_leverage_bps <= 500_000,
        CluesolError::InvalidMarketParams
    );
    let initial_margin_bps = 10_000u64 * 10_000 / args.max_leverage_bps as u64;
    require!(
        (args.maint_margin_bps as u64) < initial_margin_bps,
        CluesolError::InvalidMarketParams
    );
    require!(
        args.taker_fee_bps <= 100 && args.slippage_buffer_bps <= 500,
        CluesolError::InvalidMarketParams
    );
    require!(
        args.lot_size > 0 && args.initial_price > 0 && args.max_price_age_secs > 0,
        CluesolError::InvalidMarketParams
    );

    let m = &mut ctx.accounts.market;
    m.index = args.index;
    m.symbol = args.symbol;
    m.oracle_authority = args.oracle_authority;
    m.is_demo_oracle = args.is_demo_oracle;
    m.price = args.initial_price;
    m.price_ts = Clock::get()?.unix_timestamp;
    m.max_price_age_secs = args.max_price_age_secs;
    m.taker_fee_bps = args.taker_fee_bps;
    m.maint_margin_bps = args.maint_margin_bps;
    m.slippage_buffer_bps = args.slippage_buffer_bps;
    m.max_leverage_bps = args.max_leverage_bps;
    m.lot_size = args.lot_size;
    m.min_notional = args.min_notional;
    m.open_interest_long = 0;
    m.open_interest_short = 0;
    m.active = true;
    m.bump = ctx.bumps.market;
    Ok(())
}

// ------------------------------------------------------------ market admin ops

#[derive(Accounts)]
pub struct AdminMarket<'info> {
    pub admin: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = admin)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [MARKET_SEED, &[market.index]], bump = market.bump)]
    pub market: Account<'info, Market>,
}

pub fn set_market_status(ctx: Context<AdminMarket>, active: bool, oracle_authority: Pubkey) -> Result<()> {
    let m = &mut ctx.accounts.market;
    m.active = active;
    m.oracle_authority = oracle_authority;
    Ok(())
}

#[derive(Accounts)]
pub struct AdminConfig<'info> {
    pub admin: Signer<'info>,
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump, has_one = admin)]
    pub config: Account<'info, Config>,
}

pub fn set_paused(ctx: Context<AdminConfig>, paused: bool) -> Result<()> {
    ctx.accounts.config.paused = paused;
    Ok(())
}

// ------------------------------------------------------------------- oracle

#[derive(Accounts)]
pub struct UpdatePrice<'info> {
    pub oracle_authority: Signer<'info>,
    #[account(
        mut,
        seeds = [MARKET_SEED, &[market.index]],
        bump = market.bump,
        has_one = oracle_authority
    )]
    pub market: Account<'info, Market>,
}

pub fn update_price(ctx: Context<UpdatePrice>, price: u64) -> Result<()> {
    require!(price > 0, CluesolError::InvalidAmount);
    let now = Clock::get()?.unix_timestamp;
    let m = &mut ctx.accounts.market;
    m.price = price;
    m.price_ts = now;
    emit!(PriceUpdated {
        market_index: m.index,
        price,
        ts: now
    });
    Ok(())
}

// ------------------------------------------------------------------ house pool

#[derive(Accounts)]
pub struct HouseTransfer<'info> {
    #[account(mut)]
    pub signer: Signer<'info>,
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump, has_one = vault, has_one = collateral_mint)]
    pub config: Account<'info, Config>,
    #[account(mut)]
    pub vault: InterfaceAccount<'info, TokenAccount>,
    pub collateral_mint: InterfaceAccount<'info, Mint>,
    #[account(mut, token::mint = collateral_mint, token::authority = signer)]
    pub signer_token_account: InterfaceAccount<'info, TokenAccount>,
    pub token_program: Interface<'info, TokenInterface>,
}

/// Anyone may add liquidity to the devnet house pool (it is the counterparty
/// for the native execution engine). Only the admin may withdraw it.
pub fn fund_house(ctx: Context<HouseTransfer>, amount: u64) -> Result<()> {
    require!(amount > 0, CluesolError::InvalidAmount);
    token_interface::transfer_checked(
        CpiContext::new(
            ctx.accounts.token_program.to_account_info(),
            TransferChecked {
                from: ctx.accounts.signer_token_account.to_account_info(),
                mint: ctx.accounts.collateral_mint.to_account_info(),
                to: ctx.accounts.vault.to_account_info(),
                authority: ctx.accounts.signer.to_account_info(),
            },
        ),
        amount,
        ctx.accounts.collateral_mint.decimals,
    )?;
    let c = &mut ctx.accounts.config;
    c.house_balance = c.house_balance.checked_add(amount).ok_or(CluesolError::MathOverflow)?;
    Ok(())
}

pub fn withdraw_house(ctx: Context<HouseTransfer>, amount: u64) -> Result<()> {
    require_keys_eq!(
        ctx.accounts.signer.key(),
        ctx.accounts.config.admin,
        CluesolError::Unauthorized
    );
    require!(
        amount > 0 && amount <= ctx.accounts.config.house_balance,
        CluesolError::InsufficientHouseLiquidity
    );
    let bump = ctx.accounts.config.bump;
    let seeds: &[&[&[u8]]] = &[&[CONFIG_SEED, &[bump]]];
    token_interface::transfer_checked(
        CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            TransferChecked {
                from: ctx.accounts.vault.to_account_info(),
                mint: ctx.accounts.collateral_mint.to_account_info(),
                to: ctx.accounts.signer_token_account.to_account_info(),
                authority: ctx.accounts.config.to_account_info(),
            },
            seeds,
        ),
        amount,
        ctx.accounts.collateral_mint.decimals,
    )?;
    let c = &mut ctx.accounts.config;
    c.house_balance -= amount;
    Ok(())
}
