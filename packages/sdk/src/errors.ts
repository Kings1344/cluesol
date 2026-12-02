import { RISK_ERROR_MESSAGES, type RiskErrorName } from "@cluesol/risk";

/** Error names defined in programs/cluesol/src/errors.rs, in declaration order (codes start at 6000). */
export const PROGRAM_ERRORS = [
  "MathOverflow",
  "InvalidSize",
  "CooldownActive",
  "StopLossRequired",
  "InvalidStopLoss",
  "InvalidTakeProfit",
  "InsufficientMargin",
  "MaxLeverageExceeded",
  "TradeRiskExceeded",
  "DailyLossLimitReached",
  "DailyRiskExceeded",
  "LiquidationSafety",
  "InvalidPolicy",
  "SlippageExceeded",
  "Paused",
  "MarketInactive",
  "StalePrice",
  "InvalidSide",
  "InsufficientCollateral",
  "InsufficientHouseLiquidity",
  "TriggerNotMet",
  "StopLossCanOnlyTighten",
  "NoPendingPolicy",
  "PolicyTimelocked",
  "InvalidMarketParams",
  "InvalidAmount",
  "Unauthorized",
] as const;
export type ProgramErrorName = (typeof PROGRAM_ERRORS)[number];

const EXTRA_MESSAGES: Partial<Record<ProgramErrorName, string>> = {
  Paused: "Protocol is paused.",
  MarketInactive: "Market is not active.",
  StalePrice: "Oracle price is stale. The keeper may be offline.",
  InvalidSide: "Invalid side.",
  InsufficientCollateral: "Insufficient free collateral. Deposit USDC first.",
  InsufficientHouseLiquidity: "Insufficient house liquidity.",
  TriggerNotMet: "No trigger condition is met for this position.",
  StopLossCanOnlyTighten: "Stop-loss can only be moved to reduce risk.",
  NoPendingPolicy: "No pending policy change.",
  PolicyTimelocked: "Loosened rules are still time-locked.",
  InvalidMarketParams: "Invalid market parameters.",
  InvalidAmount: "Invalid amount.",
  Unauthorized: "Unauthorized.",
};

/** Rule violations shown with the "CLUESOL TRADE REJECTED" banner. */
export const RULE_ERRORS: ReadonlySet<string> = new Set<RiskErrorName>([
  "CooldownActive",
  "StopLossRequired",
  "InvalidStopLoss",
  "InvalidTakeProfit",
  "InsufficientMargin",
  "MaxLeverageExceeded",
  "TradeRiskExceeded",
  "DailyLossLimitReached",
  "DailyRiskExceeded",
  "LiquidationSafety",
  "SlippageExceeded",
  "InvalidSize",
]);

export interface ParsedCluesolError {
  name: ProgramErrorName | "Unknown";
  code?: number;
  /** "Cooldown active. Try again in 30 minutes." etc. */
  message: string;
  isRuleViolation: boolean;
  cooldownRemainingSecs?: number;
  logs: string[];
  signature?: string;
}

export class CluesolTxError extends Error {
  constructor(public readonly parsed: ParsedCluesolError) {
    super(parsed.message);
    this.name = "CluesolTxError";
  }
}

function collectLogs(err: unknown): string[] {
  const e = err as Record<string, any>;
  const candidates = [e?.logs, e?.transactionLogs, e?.simulationResponse?.logs, e?.error?.logs, e?.parsed?.logs];
  for (const c of candidates) if (Array.isArray(c) && c.length) return c as string[];
  return [];
}

export function messageFor(name: string, cooldownRemainingSecs?: number): string {
  if (name === "CooldownActive" && cooldownRemainingSecs !== undefined) {
    const mins = Math.max(1, Math.ceil(cooldownRemainingSecs / 60));
    return `Cooldown active. Try again in ${mins} minute${mins === 1 ? "" : "s"}.`;
  }
  return (RISK_ERROR_MESSAGES as Record<string, string>)[name] ?? EXTRA_MESSAGES[name as ProgramErrorName] ?? name;
}

/** Turns any Anchor / web3 / wallet error into a typed Cluesol error using on-chain logs. */
export function parseCluesolError(err: unknown, logsOverride?: string[], signature?: string): ParsedCluesolError {
  if (err instanceof CluesolTxError) return err.parsed;
  const logs = logsOverride ?? collectLogs(err);
  const text = [logs.join("\n"), String((err as any)?.message ?? err)].join("\n");

  let name: string | undefined;
  let code: number | undefined;
  const anchorCode = (err as any)?.error?.errorCode;
  if (anchorCode?.code) {
    name = anchorCode.code;
    code = anchorCode.number;
  }
  if (!name) {
    const m = text.match(/Error Code: (\w+)\. Error Number: (\d+)/);
    if (m) {
      name = m[1];
      code = Number(m[2]);
    }
  }
  if (!name) {
    const m = text.match(/custom program error: 0x([0-9a-f]+)/i);
    if (m) {
      code = parseInt(m[1], 16);
      name = PROGRAM_ERRORS[code - 6000];
    }
  }
  if (!name) {
    const m = text.match(/"Custom":\s*(\d+)/);
    if (m) {
      code = Number(m[1]);
      name = PROGRAM_ERRORS[code - 6000];
    }
  }
  const cd = text.match(/cooldown_remaining_secs=(\d+)/);
  const cooldownRemainingSecs = cd ? Number(cd[1]) : undefined;
  const known = name && (PROGRAM_ERRORS as readonly string[]).includes(name);
  return {
    name: known ? (name as ProgramErrorName) : "Unknown",
    code,
    message: known ? messageFor(name!, cooldownRemainingSecs) : String((err as any)?.message ?? err),
    isRuleViolation: !!name && RULE_ERRORS.has(name),
    cooldownRemainingSecs,
    logs,
    signature,
  };
}
