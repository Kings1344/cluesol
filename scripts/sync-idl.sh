#!/usr/bin/env bash
# Copies the IDL + TS types produced by `anchor build` into the SDK and the app.
set -euo pipefail
cd "$(dirname "$0")/.."
test -f target/idl/cluesol.json || { echo "target/idl/cluesol.json missing - run 'anchor build' first" >&2; exit 1; }
mkdir -p packages/sdk/src/idl
cp target/idl/cluesol.json packages/sdk/src/idl/cluesol.json
cp target/types/cluesol.ts packages/sdk/src/idl/cluesol.ts
echo "IDL synced (program id: $(node -e 'console.log(require("./target/idl/cluesol.json").address)'))"
