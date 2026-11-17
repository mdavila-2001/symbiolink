#!/usr/bin/env bash
# Sprint 04 end-to-end runner wrapper. Usage: infra/scripts/verify-sprint-04-e2e.sh [--api URL] [--skip-docker-evidence]
set -euo pipefail
exec node "$(dirname "${BASH_SOURCE[0]}")/verify-sprint-04-e2e.mjs" "$@"
