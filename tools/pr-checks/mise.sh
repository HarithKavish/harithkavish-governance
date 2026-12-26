#!/usr/bin/env bash
# Puts the pinned mise in <folder>. Usage: mise.sh <folder> [<folder that outlives this run>]
# A kept copy is only used if it matches the checksum.
set -euo pipefail
version=2026.12.12 sum=cc98a038f7c1cc65842e94f2f6640c030f992482163f50cdb86f38232b6a7a7b
to=$1/mise keep=${2:+$2/mise-$version-linux-x64}
mkdir -p "$1"
ok() { echo "$sum  $to" | sha256sum -c --status -; }
[ -z "$keep" ] || cp "$keep" "$to" 2>/dev/null || true
if ! ok; then
  curl -fsSL --retry 3 -o "$to" "https://github.com/jdx/mise/releases/download/v$version/mise-v$version-linux-x64"
  ok || { echo "mise does not match its checksum"; exit 1; }
  [ -z "$keep" ] || cp "$to" "$keep" || true
fi
chmod +x "$to"
