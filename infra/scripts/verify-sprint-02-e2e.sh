#!/usr/bin/env bash
# Sprint 02 end-to-end runner wrapper. Usage: infra/scripts/verify-sprint-02-e2e.sh [--api URL] [--skip-docker-evidence] [--strict-pending]
set -euo pipefail
exec node "$(dirname "${BASH_SOURCE[0]}")/verify-sprint-02-e2e.mjs" "$@"
