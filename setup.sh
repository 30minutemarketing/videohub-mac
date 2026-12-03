#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
if [[ "$(uname -s)" != "Darwin" ]]; then
  printf '%s\n' 'VideoHub for Mac runs on macOS only. It does not run on Windows or Linux.' >&2
  exit 1
fi
if ! command -v node >/dev/null 2>&1; then
  printf '%s\n' 'Node.js 22 or newer is required. With Homebrew: brew install node ffmpeg. Then run setup.sh again.' >&2
  exit 1
fi
exec node scripts/install.mjs setup "$@"
