#!/usr/bin/env bash
# Sprint 03 end-to-end runner wrapper. Usage: infra/scripts/verify-sprint-03-e2e.sh [--api URL] [--skip-docker-evidence]
set -euo pipefail
exec node "$(dirname "${BASH_SOURCE[0]}")/verify-sprint-03-e2e.mjs" "$@"
