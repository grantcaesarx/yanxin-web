#!/bin/bash
set -Eeuo pipefail

COZE_WORKSPACE_PATH="${COZE_WORKSPACE_PATH:-$(pwd)}"

cd "${COZE_WORKSPACE_PATH}"

echo "Installing dependencies..."
pnpm install --prefer-frozen-lockfile --prefer-offline --loglevel debug --reporter=append-only

# 事件契约 §4.1：app_version 取构建时的短提交 SHA，不写死（无 git 时退化为 unknown）
APP_VERSION_SHORT="$(git rev-parse --short HEAD 2>/dev/null || echo unknown)"
export NEXT_PUBLIC_APP_VERSION="${NEXT_PUBLIC_APP_VERSION:-${APP_VERSION_SHORT}}"
echo "Building the Next.js project (app_version=${NEXT_PUBLIC_APP_VERSION})..."
pnpm next build

echo "Bundling server with tsup..."
pnpm tsup src/server.ts --format cjs --platform node --target node20 --outDir dist --no-splitting --no-minify

echo "Build completed successfully!"
