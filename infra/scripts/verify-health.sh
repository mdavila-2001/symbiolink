#!/usr/bin/env bash
# Perimeter health check wrapper. Usage: infra/scripts/verify-health.sh
set -euo pipefail
exec node "$(dirname "${BASH_SOURCE[0]}")/verify-health.mjs" "$@"
