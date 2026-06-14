#!/usr/bin/env bash
# Drives a purchase for each product type using the existing harness.
set -u
HARNESS="/d/laragon/www/flarum/workbench/marketplace/tests/integration/stripe-purchase/drive-purchase.mjs"
export API_BASE="https://alegatest.alega.com.br/api"
export ADMIN_TOKEN="e2e25c8aff7ae63c241a1b319fa995ec9d90d31"
export SHOTS_DIR="/d/laragon/www/flarum/workbench/marketplace/tests/E2E/screenshots/full-matrix"
export EDGE_PATH="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
BUYER_A="e2e4015e1bcce9f8aa68ee970967a5caa315c0e"
BUYER_B="e2e0141aed1a65ab67b5c5fd35f244c49bcd12f"

# label product_id token cycle activation
run() {
  local label="$1" pid="$2" token="$3" cycle="${4:-}" act="${5:-}"
  echo "==================== $label (product $pid) ===================="
  USER_TOKEN="$token" PRODUCT_ID="$pid" LABEL="$label" CYCLE="$cycle" ACTIVATION_VALUES="$act" \
    CDP_PORT="$((9350 + RANDOM % 200))" node "$HARNESS" 2>&1 | tail -6
  echo "exit=$?"
  echo
}

run physical    17 "$BUYER_A"
run pool        19 "$BUYER_A"
run service     20 "$BUYER_A" "" '[{"field_id":1,"value":"e2e-test.example.com"}]'
run course      21 "$BUYER_A"
run book        22 "$BUYER_A"
run plan_onetime 24 "$BUYER_A"
run plan_monthly 23 "$BUYER_A" monthly
run seller      25 "$BUYER_B"
