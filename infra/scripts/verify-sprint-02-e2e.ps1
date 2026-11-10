# Sprint 02 end-to-end runner wrapper. Usage: .\infra\scripts\verify-sprint-02-e2e.ps1 [--api URL] [--skip-docker-evidence] [--strict-pending]
$ErrorActionPreference = "Stop"
node (Join-Path $PSScriptRoot "verify-sprint-02-e2e.mjs") @args
exit $LASTEXITCODE
