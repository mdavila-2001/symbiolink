# Perimeter health check wrapper. Usage: .\infra\scripts\verify-health.ps1
$ErrorActionPreference = "Stop"
node (Join-Path $PSScriptRoot "verify-health.mjs") @args
exit $LASTEXITCODE
