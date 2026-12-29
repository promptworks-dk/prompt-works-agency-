#!/usr/bin/env bash
# Copyright (c) PromptWorks — PromptWorks Dual License v1.0
set -euo pipefail
if ! command -v node >/dev/null; then
  echo 'PWAF requires Node.js >=22.5 (24 recommended). Install it separately; no system packages are changed.' >&2
  exit 1
fi
exec node "$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/scripts/install.mjs" "$@"
