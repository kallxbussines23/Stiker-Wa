#!/usr/bin/env bash
set -euo pipefail
TAG=v24.22.0-0
TMP=$(mktemp -d)
trap "rm -rf $TMP" EXIT
command -v gh >/dev/null || { echo "Install GitHub CLI first"; exit 1; }
gh release download "$TAG" -R fogtape/nodejs-mobile -p nodejs-mobile-android-24.22.0-0.zip -D "$TMP"
unzip -q "$TMP/nodejs-mobile-android-24.22.0-0.zip" -d "$TMP/runtime"
mkdir -p app/src/main/jniLibs/arm64-v8a app/src/main/cpp/node-include
LIB=$(find "$TMP/runtime" -path "*/arm64-v8a/libnode.so" -print -quit)
HEADER=$(find "$TMP/runtime" -path "*/node/node.h" -print -quit)
test -n "$LIB" && test -n "$HEADER"
cp "$LIB" app/src/main/jniLibs/arm64-v8a/libnode.so
cp -R "$(dirname "$HEADER")/." app/src/main/cpp/node-include/
echo "Node 24 Android arm64 runtime prepared."
