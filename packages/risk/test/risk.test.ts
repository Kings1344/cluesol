import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  DEFAULT_MARKET as m,
  DEMO_POLICY,
  Side,
  settle,
  sizeForRisk,
  tryValidateOrder,
  validatePolicy,
  isLoosening,
  usd,
  type Policy,
  type RiskState,
  RiskError,
} from "../src/index.ts";

const here = dirname(fileURLToPath(import.meta.url));
const lines = readFileSync(join(here, "vectors.csv"), "utf8")
  .split("\n")
  .filter((l) => l && !l.startsWith("#"));

test("vectors file is present and non-trivial", () => {
  assert.ok(lines.length >= 1200);
});

test("sizing matches Rust exactly", () => {
  let n = 0;
  for (const l of lines.filter((l) => l.startsWith("size,"))) {
    const f = l.split(",");
    const [side, price, stop, budget, lev, buf] = [Number(f[1]), BigInt(f[2]), BigInt(f[3]), BigInt(f[4]), Number(f[5]), Number(f[6])];
    const p: Policy = { ...DEMO_POLICY, maxLeverageBps: lev, minLiqBufferBps: buf };
    let got: string;
    try {
      const r = sizeForRisk(m, p, side as Side, price, stop, budget);
      got = `ok,${r.size},${r.margin}`;
    } catch (e) {
      got = `err,${(e as RiskError).code}`;
    }
    assert.equal(got, f.slice(7).join(","), l);
    n++;
  }
  assert.equal(n, 400);
});

test("order validation matches Rust exactly", () => {
  let n = 0;
  for (const l of lines.filter((l) => l.startsWith("order,"))) {
    const f = l.split(",");
    const b = (i: number) => BigInt(f[i]);
    const p: Policy = {
      maxLossPerTrade: b(7),
      maxLeverageBps: Number(f[8]),
      dailyLossLimit: b(9),
      maxConsecutiveLosses: Number(f[10]),
      cooldownSecs: Number(f[11]),
      requireStopLoss: f[12] === "1",
      minLiqBufferBps: Number(f[13]),
    };
    const s: RiskState = { dailyRealizedPnl: b(14), dayIndex: b(15), consecutiveLosses: Number(f[16]), cooldownUntil: b(17), openRisk: b(18) };
    const r = tryValidateOrder(m, p, s, { side: Number(f[1]) as Side, size: b(2), margin: b(3), stopPrice: b(4), takeProfitPrice: b(5) }, b(6), b(19));
    const got = r.ok
      ? `ok,${r.quote.entryPrice},${r.quote.notional},${r.quote.openFee},${r.quote.maintMargin},${r.quote.liqPrice},${r.quote.riskAmount},${r.quote.leverageBps}`
      : `err,${r.error}`;
    assert.equal(got, f.slice(20).join(","), l);
    n++;
  }
  assert.equal(n, 400);
});

test("settlement matches Rust exactly", () => {
  for (const l of lines.filter((l) => l.startsWith("settle,"))) {
    const f = l.split(",");
    const r = settle(m, Number(f[1]) as Side, BigInt(f[2]), BigInt(f[3]), BigInt(f[4]), BigInt(f[5]), BigInt(f[6]));
    assert.equal(`${r.payout},${r.realizedPnl},${r.closeFee}`, f.slice(7).join(","), l);
  }
});

test("demo scenario: $10 risk SOL long at 5x is valid; 10x revenge is not", () => {
  const now = 1_790_000_000n;
  const s: RiskState = { dailyRealizedPnl: 0n, dayIndex: 0n, consecutiveLosses: 0, cooldownUntil: 0n, openRisk: 0n };
  const sized = sizeForRisk(m, DEMO_POLICY, Side.Long, usd(150), usd(147), usd(10));
  const ok = tryValidateOrder(m, DEMO_POLICY, s, { side: Side.Long, ...sized, stopPrice: usd(147), takeProfitPrice: 0n }, usd(150), now);
  assert.ok(ok.ok);
  const revenge = tryValidateOrder(
    m,
    DEMO_POLICY,
    { ...s, cooldownUntil: now + 1800n },
    { side: Side.Long, size: sized.size, margin: (sized.size * 150n) / 1000n / 10n, stopPrice: usd(147), takeProfitPrice: 0n },
    usd(150),
    now,
  );
  assert.deepEqual(revenge, { ok: false, error: "CooldownActive" });
});

test("policy helpers", () => {
  validatePolicy(DEMO_POLICY, 200_000);
  assert.throws(() => validatePolicy({ ...DEMO_POLICY, dailyLossLimit: usd(5) }, 200_000));
  assert.equal(isLoosening(DEMO_POLICY, { ...DEMO_POLICY, maxLeverageBps: 100_000 }), true);
  assert.equal(isLoosening(DEMO_POLICY, { ...DEMO_POLICY, maxLeverageBps: 30_000 }), false);
});
