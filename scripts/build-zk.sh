#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

BUILD_DIR="$ROOT_DIR/circom/build"
SNARKJS="$ROOT_DIR/packages/zk-compliance/node_modules/.bin/snarkjs"
CIRCOM_INCLUDE="$ROOT_DIR/packages/zk-compliance/node_modules/circomlib/circuits"
PTAU_POWER="${ZK_PTAU_POWER:-15}"

read_env_value() {
  local key="$1"
  local file="$ROOT_DIR/.env"
  [ -f "$file" ] || return 0
  grep -E "^${key}=" "$file" | tail -n 1 | cut -d= -f2- | sed -E 's/^"//; s/"$//; s/^'"'"'//; s/'"'"'$//'
}

mkdir -p "$BUILD_DIR"

echo "[zk] Compiling payroll_compliance.circom"
pnpm exec circom2 circuits/payroll_compliance.circom \
  --r1cs --wasm --sym \
  -l "$CIRCOM_INCLUDE" \
  -o "$BUILD_DIR"

if [ ! -f "$BUILD_DIR/pot${PTAU_POWER}_final.ptau" ]; then
  ENTROPY="${ZK_SETUP_ENTROPY:-$(read_env_value ZK_SETUP_ENTROPY)}"
  if [ -z "$ENTROPY" ]; then
    echo "[zk] Missing ZK setup entropy; set ZK_SETUP_ENTROPY in .env or the environment" >&2
    exit 1
  fi
  echo "[zk] Generating Powers of Tau (2^${PTAU_POWER})"
  "$SNARKJS" powersoftau new bn128 "$PTAU_POWER" "$BUILD_DIR/pot${PTAU_POWER}_0000.ptau" >/dev/null
  "$SNARKJS" powersoftau contribute "$BUILD_DIR/pot${PTAU_POWER}_0000.ptau" \
    "$BUILD_DIR/pot${PTAU_POWER}_0001.ptau" \
    --name="passkey payroll contribution" -e="$ENTROPY" >/dev/null
  "$SNARKJS" powersoftau prepare phase2 "$BUILD_DIR/pot${PTAU_POWER}_0001.ptau" \
    "$BUILD_DIR/pot${PTAU_POWER}_final.ptau" >/dev/null
fi

if [ ! -f "$BUILD_DIR/payroll_compliance_final.zkey" ]; then
  ENTROPY="${ZK_SETUP_ENTROPY:-$(read_env_value ZK_SETUP_ENTROPY)}"
  if [ -z "$ENTROPY" ]; then
    echo "[zk] Missing ZK setup entropy; set ZK_SETUP_ENTROPY in .env or the environment" >&2
    exit 1
  fi
  echo "[zk] Groth16 setup + zkey contribution"
  "$SNARKJS" groth16 setup "$BUILD_DIR/payroll_compliance.r1cs" \
    "$BUILD_DIR/pot${PTAU_POWER}_final.ptau" \
    "$BUILD_DIR/payroll_compliance_0000.zkey" >/dev/null
  "$SNARKJS" zkey contribute "$BUILD_DIR/payroll_compliance_0000.zkey" \
    "$BUILD_DIR/payroll_compliance_final.zkey" \
    --name="passkey payroll contribution" -e="$ENTROPY" >/dev/null
fi

"$SNARKJS" zkey export verificationkey \
  "$BUILD_DIR/payroll_compliance_final.zkey" \
  "$BUILD_DIR/verification_key.json" >/dev/null

node "$ROOT_DIR/scripts/export-vk-bin.mjs"

echo "[zk] Artifacts ready in $BUILD_DIR"
