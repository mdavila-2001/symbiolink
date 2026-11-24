<#
 SymbioLink - Verificacion de almacenamiento S3 (Neon Storage / MinIO)
 Idempotente: crea el bucket si falta, usa un objeto efimero y lo elimina.
 Delega en verify_s3_storage.py (boto3) y lee las variables AWS_* de .env.
 Si la politica de ejecucion es Restricted:
   powershell -ExecutionPolicy Bypass -File .\infra\scripts\verify-s3-storage.ps1
#>
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$ExitFail = 1
$RootDir = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$ScriptPath = Join-Path $RootDir 'infra\scripts\verify_s3_storage.py'
$MediaVenv = Join-Path $RootDir 'apps\symbiolink-ms-media\.venv'

function Test-PythonModules([string]$Executable, [string[]]$Prefix) {
    & $Executable @Prefix -I -c 'import boto3, dotenv' *> $null
    return ($LASTEXITCODE -eq 0)
}

function Find-Python {
    $candidates = @(
        @{ Exe = $env:SYMBIOLINK_PYTHON; Prefix = @() },
        @{ Exe = (Join-Path $MediaVenv 'Scripts\python.exe'); Prefix = @() },
        @{ Exe = 'py'; Prefix = @('-3') },
        @{ Exe = 'python'; Prefix = @() }
    )
    foreach ($candidate in $candidates) {
        if (-not $candidate.Exe) { continue }
        $command = Get-Command $candidate.Exe -ErrorAction SilentlyContinue
        if (-not $command -or $command.Source -like '*\WindowsApps\*') { continue }
        if (Test-PythonModules $command.Source $candidate.Prefix) { return $candidate + @{ Source = $command.Source } }
    }
    return $null
}

$python = Find-Python
if (-not $python) {
    Write-Host '[FAIL] No hay un Python con boto3 y python-dotenv.'
    Write-Host '       Instala: pip install boto3 python-dotenv (o define SYMBIOLINK_PYTHON).'
    exit $ExitFail
}

& $python.Source @($python.Prefix) -I -X utf8 $ScriptPath @args
exit $LASTEXITCODE
