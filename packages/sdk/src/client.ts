import { AnchorProvider, BN, EventParser, Program } from "./anchor-compat";
import {
  ComputeBudgetProgram,
  PublicKey,
  Transaction,
  type Commitment,
  type Connection,
  type TransactionSignature,
} from "@solana/web3.js";
import { getAssociatedTokenAddressSync, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import {
  Side,
  type MarketParams,
  type OrderRequest,
  type Policy,
  type RiskState,
} from "@cluesol/risk";
import type { Cluesol } from "./idl/cluesol";
import IDL from "./idl/cluesol.json";
import { configPda, marketPda, positionPda, profilePda, vaultPda } from "./pda";
import { CluesolTxError, parseCluesolError } from "./errors";

// ------------------------------------------------------------------- types

export interface PolicyInput {
  maxLossPerTrade: bigint;
  maxLeverageBps: number;
  dailyLossLimit: bigint;
  maxConsecutiveLosses: number;
  cooldownSecs: number;
  requireStopLoss: boolean;
  minLiqBufferBps: number;
}

export interface ConfigView {
  address: PublicKey;
  admin: PublicKey;
  collateralMint: PublicKey;
  vault: PublicKey;
  policyTimelockSecs: number;
  houseBalance: bigint;
  totalUserCollateral: bigint;
  paused: boolean;
}

export interface MarketView {
  address: PublicKey;
  index: number;
  symbol: string;
  oracleAuthority: PublicKey;
  isDemoOracle: boolean;
  price: bigint;
  priceTs: number;
  maxPriceAgeSecs: number;
  params: MarketParams;
  openInterestLong: bigint;
  openInterestShort: bigint;
  active: boolean;
}

export interface ProfileView {
  address: PublicKey;
  owner: PublicKey;
  policy: Policy;
  pendingPolicy: Policy | null;
  pendingEffectiveAt: number;
  state: RiskState;
  openPositions: number;
  freeCollateral: bigint;
  lockedCollateral: bigint;
  totalRealizedPnl: bigint;
  totalTrades: number;
  totalWins: number;
  totalLosses: number;
  cooldownsTriggered: number;
  nextPositionId: bigint;
  createdAt: number;
  updatedAt: number;
}

export interface PositionView {
  address: PublicKey;
  owner: PublicKey;
  market: PublicKey;
  marketIndex: number;
  id: bigint;
  side: Side;
  size: bigint;
  entryPrice: bigint;
  margin: bigint;
  openFee: bigint;
  stopPrice: bigint;
  takeProfitPrice: bigint;
  liqPrice: bigint;
  riskAmount: bigint;
  leverageBps: bigint;
  openedAt: number;
}

export interface OrderInput extends OrderRequest {
  marketIndex: number;
  /** 0n disables the slippage guard. */
  acceptablePrice: bigint;
}

export interface SendOptions {
  /**
   * When true the transaction skips preflight so a rejected trade is still
   * landed on-chain (failed, fee paid) and gets an explorer link — useful to
   * prove to judges that the program, not the UI, rejected it.
   */
  recordOnchain?: boolean;
  commitment?: Commitment;
}

export interface HistoryEvent {
  /** camelCase event name, e.g. "positionClosed" */
  name: string;
  signature: string;
  slot: number;
  blockTime: number | null;
  data: Record<string, any>;
}

// ------------------------------------------------------------------ helpers

const bn = (x: bigint | number) => new BN(x.toString());
const big = (x: BN | number | bigint) => BigInt(x.toString());

const toPolicy = (p: any): Policy => ({
  maxLossPerTrade: big(p.maxLossPerTrade),
  maxLeverageBps: Number(p.maxLeverageBps),
  dailyLossLimit: big(p.dailyLossLimit),
  maxConsecutiveLosses: Number(p.maxConsecutiveLosses),
  cooldownSecs: Number(p.cooldownSecs),
  requireStopLoss: Boolean(p.requireStopLoss),
  minLiqBufferBps: Number(p.minLiqBufferBps),
});

const policyArg = (p: PolicyInput) => ({
  maxLossPerTrade: bn(p.maxLossPerTrade),
  maxLeverageBps: p.maxLeverageBps,
  dailyLossLimit: bn(p.dailyLossLimit),
  maxConsecutiveLosses: p.maxConsecutiveLosses,
  cooldownSecs: p.cooldownSecs,
  requireStopLoss: p.requireStopLoss,
  minLiqBufferBps: p.minLiqBufferBps,
});

const orderArg = (o: OrderInput) => ({
  side: o.side,
  size: bn(o.size),
  margin: bn(o.margin),
  stopPrice: bn(o.stopPrice),
  takeProfitPrice: bn(o.takeProfitPrice),
  acceptablePrice: bn(o.acceptablePrice),
});

export const decodeSymbol = (bytes: number[] | Uint8Array) =>
  Buffer.from(bytes as any)
    .toString("utf8")
    .replace(/\0+$/, "");

export const encodeSymbol = (s: string) => {
  const b = Buffer.alloc(16);
  b.write(s.slice(0, 16), "utf8");
  return Array.from(b);
};

// ------------------------------------------------------------------- client

export class CluesolClient {
  readonly program: Program<Cluesol>;

  constructor(provider: AnchorProvider, programId?: PublicKey) {
    const idl = programId ? { ...(IDL as any), address: programId.toBase58() } : (IDL as any);
    this.program = new Program<Cluesol>(idl, provider);
  }

  static fromProgram(program: Program<Cluesol>): CluesolClient {
    const c = Object.create(CluesolClient.prototype) as CluesolClient;
    (c as any).program = program;
    return c;
  }

  get provider(): AnchorProvider {
    return this.program.provider as AnchorProvider;
  }
  get connection(): Connection {
    return this.provider.connection;
  }
  get programId(): PublicKey {
    return this.program.programId;
  }
  get wallet(): PublicKey {
    return this.provider.wallet.publicKey;
  }

  // ----- addresses
  configAddress = () => configPda(this.programId);
  vaultAddress = () => vaultPda(this.programId);
  marketAddress = (i: number) => marketPda(this.programId, i);
  profileAddress = (owner = this.wallet) => profilePda(this.programId, owner);
  positionAddress = (owner: PublicKey, id: bigint | number) => positionPda(this.programId, owner, id);

  // ----- reads
  async fetchConfig(): Promise<ConfigView | null> {
    const address = this.configAddress();
    const c: any = await this.program.account.config.fetchNullable(address);
    if (!c) return null;
    return {
      address,
      admin: c.admin,
      collateralMint: c.collateralMint,
      vault: c.vault,
      policyTimelockSecs: Number(c.policyTimelockSecs),
      houseBalance: big(c.houseBalance),
      totalUserCollateral: big(c.totalUserCollateral),
      paused: c.paused,
    };
  }

  private toMarket(address: PublicKey, m: any): MarketView {
    return {
      address,
      index: m.index,
      symbol: decodeSymbol(m.symbol),
      oracleAuthority: m.oracleAuthority,
      isDemoOracle: m.isDemoOracle,
      price: big(m.price),
      priceTs: Number(m.priceTs),
      maxPriceAgeSecs: m.maxPriceAgeSecs,
      params: {
        takerFeeBps: m.takerFeeBps,
        maintMarginBps: m.maintMarginBps,
        slippageBufferBps: m.slippageBufferBps,
        maxLeverageBps: m.maxLeverageBps,
        lotSize: big(m.lotSize),
        minNotional: big(m.minNotional),
      },
      openInterestLong: big(m.openInterestLong),
      openInterestShort: big(m.openInterestShort),
      active: m.active,
    };
  }

  async fetchMarket(index: number): Promise<MarketView | null> {
    const address = this.marketAddress(index);
    const m = await this.program.account.market.fetchNullable(address);
    return m ? this.toMarket(address, m) : null;
  }

  async fetchMarkets(): Promise<MarketView[]> {
    const all = await this.program.account.market.all();
    return all.map((a) => this.toMarket(a.publicKey, a.account)).sort((a, b) => a.index - b.index);
  }

  async fetchProfile(owner = this.wallet): Promise<ProfileView | null> {
    const address = this.profileAddress(owner);
    const p: any = await this.program.account.riskProfile.fetchNullable(address);
    if (!p) return null;
    return {
      address,
      owner: p.owner,
      policy: toPolicy(p.policy),
      pendingPolicy: p.hasPendingPolicy ? toPolicy(p.pendingPolicy) : null,
      pendingEffectiveAt: Number(p.pendingEffectiveAt),
      state: {
        dailyRealizedPnl: big(p.dailyRealizedPnl),
        dayIndex: big(p.dayIndex),
        consecutiveLosses: p.consecutiveLosses,
        cooldownUntil: big(p.cooldownUntil),
        openRisk: big(p.openRisk),
      },
      openPositions: p.openPositions,
      freeCollateral: big(p.freeCollateral),
      lockedCollateral: big(p.lockedCollateral),
      totalRealizedPnl: big(p.totalRealizedPnl),
      totalTrades: Number(p.totalTrades),
      totalWins: Number(p.totalWins),
      totalLosses: Number(p.totalLosses),
      cooldownsTriggered: p.cooldownsTriggered,
      nextPositionId: big(p.nextPositionId),
      createdAt: Number(p.createdAt),
      updatedAt: Number(p.updatedAt),
    };
  }

  private toPosition(address: PublicKey, p: any): PositionView {
    return {
      address,
      owner: p.owner,
      market: p.market,
      marketIndex: p.marketIndex,
      id: big(p.id),
      side: p.side as Side,
      size: big(p.size),
      entryPrice: big(p.entryPrice),
      margin: big(p.margin),
      openFee: big(p.openFee),
      stopPrice: big(p.stopPrice),
      takeProfitPrice: big(p.takeProfitPrice),
      liqPrice: big(p.liqPrice),
      riskAmount: big(p.riskAmount),
      leverageBps: big(p.leverageBps),
      openedAt: Number(p.openedAt),
    };
  }

  async fetchPositions(owner?: PublicKey): Promise<PositionView[]> {
    const filters = owner ? [{ memcmp: { offset: 8, bytes: owner.toBase58() } }] : [];
    const all = await this.program.account.position.all(filters);
    return all.map((a) => this.toPosition(a.publicKey, a.account)).sort((a, b) => Number(a.id - b.id));
  }

  async collateralBalance(owner = this.wallet, mint?: PublicKey): Promise<bigint> {
    const m = mint ?? (await this.fetchConfig())?.collateralMint;
    if (!m) return 0n;
    const ata = getAssociatedTokenAddressSync(m, owner, true);
    try {
      const b = await this.connection.getTokenAccountBalance(ata);
      return BigInt(b.value.amount);
    } catch {
      return 0n;
    }
  }

  /** Parses Cluesol events from recent transactions touching the user's profile PDA. */
  /**
   * Program events from the profile's transactions, newest first. Failed
   * transactions (orders the program refused, recorded on-chain) are returned
   * as `orderRejected` with the parsed program error and the decoded order.
   */
  async fetchHistory(owner = this.wallet, limit = 50): Promise<HistoryEvent[]> {
    const sigs = await this.connection.getSignaturesForAddress(this.profileAddress(owner), { limit });
    const parser = new EventParser(this.programId, this.program.coder);
    const out: HistoryEvent[] = [];
    const txs = await Promise.all(
      sigs.map((s) => this.connection.getTransaction(s.signature, { maxSupportedTransactionVersion: 0, commitment: "confirmed" }).catch(() => null)),
    );
    txs.forEach((tx, i) => {
      const sig = sigs[i];
      const logs = tx?.meta?.logMessages;
      const base = { signature: sig.signature, slot: sig.slot, blockTime: sig.blockTime ?? null };
      if (sig.err) {
        if (!tx) return;
        const parsed = parseCluesolError({ message: JSON.stringify(sig.err) }, logs ?? []);
        let instruction: string | undefined;
        let order: Record<string, any> | undefined;
        let accounts: string[] = [];
        try {
          const msg: any = tx.transaction.message;
          const keys: PublicKey[] = msg.staticAccountKeys ?? msg.accountKeys ?? [];
          for (const ix of msg.compiledInstructions ?? []) {
            if (!keys[ix.programIdIndex]?.equals(this.programId)) continue;
            const dec: any = this.program.coder.instruction.decode(Buffer.from(ix.data));
            if (!dec) continue;
            instruction = dec.name;
            order = Object.values(dec.data ?? {}).find((v: any) => v && typeof v === "object" && "size" in v) as any;
            accounts = ix.accountKeyIndexes.map((k: number) => keys[k]?.toBase58()).filter(Boolean);
          }
        } catch {
          /* undecodable: keep the error only */
        }
        out.push({ name: "orderRejected", ...base, data: { error: { name: parsed.name, code: parsed.code, message: parsed.message }, instruction, order, accounts } });
        return;
      }
      if (!logs) return;
      for (const ev of parser.parseLogs(logs)) {
        out.push({ name: ev.name.charAt(0).toLowerCase() + ev.name.slice(1), ...base, data: ev.data as any });
      }
    });
    return out;
  }

  // ----- sending

  /**
   * Sends a transaction built by Anchor. Errors are always converted into
   * `CluesolTxError` carrying the program logs, error name and cooldown time.
   */
  async send(tx: Transaction, opts: SendOptions = {}): Promise<TransactionSignature> {
    const commitment = opts.commitment ?? "confirmed";
    tx.instructions.unshift(ComputeBudgetProgram.setComputeUnitLimit({ units: 300_000 }));
    if (!opts.recordOnchain) {
      try {
        return await this.provider.sendAndConfirm(tx, [], { commitment });
      } catch (e) {
        let logs: string[] | undefined;
        try {
          logs = typeof (e as any)?.getLogs === "function" ? await (e as any).getLogs(this.connection) : undefined;
        } catch {
          /* ignore */
        }
        throw new CluesolTxError(parseCluesolError(e, logs));
      }
    }
    const { blockhash, lastValidBlockHeight } = await this.connection.getLatestBlockhash(commitment);
    tx.feePayer = this.wallet;
    tx.recentBlockhash = blockhash;
    const signed = await this.provider.wallet.signTransaction(tx);
    const sig = await this.connection.sendRawTransaction(signed.serialize(), { skipPreflight: true });
    const res = await this.connection.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, commitment);
    if (res.value.err) {
      let logs: string[] = [];
      for (let i = 0; i < 10 && logs.length === 0; i++) {
        const t = await this.connection.getTransaction(sig, { maxSupportedTransactionVersion: 0, commitment: "confirmed" });
        logs = t?.meta?.logMessages ?? [];
        if (!logs.length) await new Promise((r) => setTimeout(r, 500));
      }
      throw new CluesolTxError(parseCluesolError(res.value.err, logs, sig));
    }
    return sig;
  }

  // ----- profile

  async initializeProfile(policy: PolicyInput, opts?: SendOptions) {
    const tx = await this.program.methods
      .initializeProfile(policyArg(policy))
      .accountsPartial({ owner: this.wallet, config: this.configAddress(), profile: this.profileAddress() })
      .transaction();
    return this.send(tx, opts);
  }

  async updatePolicy(policy: PolicyInput, opts?: SendOptions) {
    const tx = await this.program.methods
      .updatePolicy(policyArg(policy))
      .accountsPartial({ owner: this.wallet, config: this.configAddress(), profile: this.profileAddress() })
      .transaction();
    return this.send(tx, opts);
  }

  async applyPendingPolicy(opts?: SendOptions) {
    const tx = await this.program.methods
      .applyPendingPolicy()
      .accountsPartial({ owner: this.wallet, config: this.configAddress(), profile: this.profileAddress() })
      .transaction();
    return this.send(tx, opts);
  }

  async cancelPendingPolicy(opts?: SendOptions) {
    const tx = await this.program.methods
      .cancelPendingPolicy()
      .accountsPartial({ owner: this.wallet, config: this.configAddress(), profile: this.profileAddress() })
      .transaction();
    return this.send(tx, opts);
  }

  private async collateralAccounts() {
    const cfg = await this.fetchConfig();
    if (!cfg) throw new Error("Cluesol is not initialized on this cluster (config account missing).");
    return {
      owner: this.wallet,
      config: cfg.address,
      profile: this.profileAddress(),
      vault: cfg.vault,
      collateralMint: cfg.collateralMint,
      ownerTokenAccount: getAssociatedTokenAddressSync(cfg.collateralMint, this.wallet, true),
      tokenProgram: TOKEN_PROGRAM_ID,
    };
  }

  async deposit(amount: bigint, opts?: SendOptions) {
    const tx = await this.program.methods.deposit(bn(amount)).accountsPartial(await this.collateralAccounts()).transaction();
    return this.send(tx, opts);
  }

  async withdraw(amount: bigint, opts?: SendOptions) {
    const tx = await this.program.methods.withdraw(bn(amount)).accountsPartial(await this.collateralAccounts()).transaction();
    return this.send(tx, opts);
  }

  async checkCooldown(owner = this.wallet, opts?: SendOptions) {
    const tx = await this.program.methods.checkCooldown().accountsPartial({ profile: this.profileAddress(owner) }).transaction();
    return this.send(tx, opts);
  }

  // ----- trading

  /** Runs every on-chain rule via simulation without sending anything. */
  async simulateValidateTrade(order: OrderInput, owner = this.wallet) {
    const ix = await this.program.methods
      .validateTrade(orderArg(order))
      .accountsPartial({ profile: this.profileAddress(owner), market: this.marketAddress(order.marketIndex) })
      .instruction();
    const tx = new Transaction().add(ix);
    tx.feePayer = this.wallet;
    tx.recentBlockhash = (await this.connection.getLatestBlockhash()).blockhash;
    const sim = await this.connection.simulateTransaction(tx);
    if (sim.value.err) return { ok: false as const, error: parseCluesolError(sim.value.err, sim.value.logs ?? []) };
    return { ok: true as const, logs: sim.value.logs ?? [] };
  }

  async openPosition(order: OrderInput, opts?: SendOptions): Promise<{ signature: string; position: PublicKey }> {
    const profile = await this.fetchProfile();
    if (!profile) throw new Error("Create your risk policy before trading.");
    const position = this.positionAddress(this.wallet, profile.nextPositionId);
    const tx = await this.program.methods
      .openPosition(orderArg(order))
      .accountsPartial({
        owner: this.wallet,
        config: this.configAddress(),
        market: this.marketAddress(order.marketIndex),
        profile: profile.address,
        position,
      })
      .transaction();
    const signature = await this.send(tx, opts);
    return { signature, position };
  }

  async closePosition(position: PositionView, opts?: SendOptions) {
    const tx = await this.program.methods
      .closePosition()
      .accountsPartial({
        owner: this.wallet,
        config: this.configAddress(),
        market: position.market,
        profile: this.profileAddress(),
        position: position.address,
      })
      .transaction();
    return this.send(tx, opts);
  }

  async updateStopLoss(position: PositionView, newStop: bigint, opts?: SendOptions) {
    const tx = await this.program.methods
      .updateStopLoss(bn(newStop))
      .accountsPartial({
        owner: this.wallet,
        market: position.market,
        profile: this.profileAddress(),
        position: position.address,
      })
      .transaction();
    return this.send(tx, opts);
  }

  /** Keeper action: closes a position whose stop/TP/liquidation condition is met. */
  async executeTrigger(position: PositionView, opts?: SendOptions) {
    const tx = await this.program.methods
      .executeTrigger()
      .accountsPartial({
        keeper: this.wallet,
        config: this.configAddress(),
        market: position.market,
        owner: position.owner,
        profile: this.profileAddress(position.owner),
        position: position.address,
      })
      .transaction();
    return this.send(tx, opts);
  }

  // ----- admin / operator

  async updatePrice(marketIndex: number, price: bigint, opts?: SendOptions) {
    const tx = await this.program.methods
      .updatePrice(bn(price))
      .accountsPartial({ oracleAuthority: this.wallet, market: this.marketAddress(marketIndex) })
      .transaction();
    return this.send(tx, opts);
  }
}
