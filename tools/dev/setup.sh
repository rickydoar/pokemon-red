#!/bin/sh
# Installs the preview harness dependencies and starts a dev server without hot reload.
cd "$(dirname "$0")/../.."
[ -d node_modules ] || npm install
mkdir -p /tmp/dev
[ -d /tmp/dev/node_modules/playwright-core ] || (cd /tmp/dev && npm init -y >/dev/null && npm i playwright-core >/dev/null)
curl -s -o /dev/null http://127.0.0.1:5173/ || { nohup npx vite --config tools/dev/vite.dev.mjs > /tmp/dev/vite.log 2>&1 & sleep 3; }
echo "ready: http://127.0.0.1:5173"
