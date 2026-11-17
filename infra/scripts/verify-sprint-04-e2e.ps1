# Sprint 04 end-to-end runner wrapper. Usage: .\infra\scripts\verify-sprint-04-e2e.ps1 [--api URL] [--skip-docker-evidence]
$ErrorActionPreference = "Stop"
node (Join-Path $PSScriptRoot "verify-sprint-04-e2e.mjs") @args
exit $LASTEXITCODE
