import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { PROGRAM_ERRORS, parseCluesolError } from "../src/errors.ts";
import { pythToMicro } from "../src/pyth.ts";

const here = dirname(fileURLToPath(import.meta.url));

test("SDK error table matches programs/cluesol/src/errors.rs order", () => {
  const src = readFileSync(join(here, "../../../programs/cluesol/src/errors.rs"), "utf8");
  const body = src.slice(src.indexOf("pub enum CluesolError"), src.indexOf("impl From<RiskError>"));
  const names = [...body.matchAll(/^\s{4}([A-Z]\w+),\s*$/gm)].map((m) => m[1]);
  assert.deepEqual(names, [...PROGRAM_ERRORS]);
});

test("parses the cooldown rejection from program logs", () => {
  const logs = [
    "Program C1ueso... invoke [1]",
    "Program log: Instruction: OpenPosition",
    "Program log: CLUESOL TRADE REJECTED",
    "Program log: Cooldown active. Try again in 30 minutes.",
    "Program log: cooldown_remaining_secs=1795",
    "Program log: AnchorError occurred. Error Code: CooldownActive. Error Number: 6002. Error Message: CLUESOL TRADE REJECTED: Cooldown active..",
  ];
  const p = parseCluesolError(new Error("Simulation failed"), logs);
  assert.equal(p.name, "CooldownActive");
  assert.equal(p.code, 6002);
  assert.equal(p.isRuleViolation, true);
  assert.equal(p.cooldownRemainingSecs, 1795);
  assert.equal(p.message, "Cooldown active. Try again in 30 minutes.");
});

test("parses a raw custom program error code", () => {
  const p = parseCluesolError(new Error("failed to send transaction: custom program error: 0x1777"));
  assert.equal(p.code, 0x1777);
  assert.equal(p.name, "MaxLeverageExceeded");
  assert.equal(p.message, "Maximum leverage exceeded.");
});

test("pyth price conversion", () => {
  assert.equal(pythToMicro(15_012_345_678n, -8), 150_123_456n);
  assert.equal(pythToMicro(150n, 0), 150_000_000n);
});
