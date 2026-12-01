#!/bin/bash
# AC0 品牌检索（范围：src/ + 构建产物 + 渲染 HTML；docs 里的书名引用豁免）。
# 用法：bash scripts/brand-check.sh   （先 pnpm build，脚本会起一次生产服务取三条路由）
set -uo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

OLD='衍心'
FAIL=0
PORT="${BRAND_CHECK_PORT:-5199}"
SERVER_PID=""

cleanup() {
  if [ -n "$SERVER_PID" ]; then kill "$SERVER_PID" 2>/dev/null || true; fi
}
trap cleanup EXIT

report() {
  local name="$1" count="$2" out="$3"
  if [ "$count" -gt 0 ]; then
    FAIL=1
    echo "FAIL  $name: $count 处"
    echo "$out" | head -40 | sed 's/^/      /'
  else
    echo "PASS  $name: 0 处"
  fi
}

echo "== 1/3 src/ =="
SRC_OUT="$(git grep -n "$OLD" -- src || true)"
report "src/（排除 docs）" "$(printf '%s' "$SRC_OUT" | grep -c "$OLD" || true)" "$SRC_OUT"

echo "== 2/3 构建产物（.next + dist） =="
BUILD_OUT="$(grep -r -o "$OLD" .next dist 2>/dev/null || true)"
report "构建产物" "$(printf '%s' "$BUILD_OUT" | grep -c "$OLD" || true)" "$BUILD_OUT"

echo "== 3/3 渲染 HTML（/ /chat /insight） =="
if [ ! -f dist/server.js ]; then
  echo "SKIP  渲染 HTML：dist/server.js 不存在，先 pnpm build"
  FAIL=1
else
  PORT="$PORT" COZE_PROJECT_ENV=PROD node dist/server.js >/tmp/brand-check-server.log 2>&1 &
  SERVER_PID=$!
  for _ in $(seq 1 40); do
    if curl -sf "http://127.0.0.1:$PORT/" >/dev/null 2>&1; then break; fi
    sleep 0.25
  done
  HTML=""
  for route in / /chat /insight; do
    BODY="$(curl -sf "http://127.0.0.1:$PORT$route" || true)"
    N="$(printf '%s' "$BODY" | grep -o "$OLD" | wc -l | tr -d ' ')"
    echo "      $route: $N 处"
    HTML="$HTML$BODY"
  done
  report "渲染 HTML" "$(printf '%s' "$HTML" | grep -o "$OLD" | wc -l | tr -d ' ')" "三条路由合计命中"
fi

echo "== 参考：docs 书名（豁免） =="
git grep -n "$OLD" -- docs || true

# 「言心」仍应存在（v1 对外名）
YX="$(git grep -c '言心' -- src | awk -F: '{s+=$2} END {print s+0}')"
echo "== 言心（src，应 > 0）：$YX 处 =="
if [ "$YX" -le 0 ]; then FAIL=1; fi

if [ "$FAIL" -ne 0 ]; then
  echo "BRAND-CHECK: FAIL"
  exit 1
fi
echo "BRAND-CHECK: PASS（衍心 0；docs 书名 1 处豁免在外）"
