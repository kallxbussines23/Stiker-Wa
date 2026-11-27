#!/usr/bin/env bash
set -euo pipefail
npm install --omit=dev --prefix node-engine
rm -rf node-engine/node_modules/.bin
mkdir -p app/src/main/assets/nodeapp
cp node-engine/server.mjs app/src/main/assets/nodeapp/
cp -R node-engine/lib app/src/main/assets/nodeapp/
cp -R node-engine/node_modules app/src/main/assets/nodeapp/
bash scripts/prepare-node-runtime.sh
echo "Build inputs staged. Now run: gradle assembleDebug"
