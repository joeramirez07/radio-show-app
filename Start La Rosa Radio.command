#!/bin/zsh
# Double-click to start the station.
cd "${0:A:h}" || exit 1
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
if ! command -v node >/dev/null; then
  echo "Node.js is missing. Install it from https://nodejs.org, then try again."
  exit 1
fi
node scripts/broadcast.js
