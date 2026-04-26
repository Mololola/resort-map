#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# run.sh — single entrypoint for the Resort Cabana Booking app
#
# Usage:
#   ./run.sh [--map <path>] [--bookings <path>] [--port <port>]
#
# Defaults:
#   --map      map.ascii
#   --bookings bookings.json
#   --port     3000
# ---------------------------------------------------------------------------

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# Install dependencies if node_modules is missing
if [ ! -d node_modules ]; then
  echo "📦 Installing dependencies..."
  npm install --omit=dev
fi

echo "🏖  Starting Resort Map server..."
node server.js "$@"
