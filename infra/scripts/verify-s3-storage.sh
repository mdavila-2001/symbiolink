#!/usr/bin/env bash
# ==============================================================================
# SymbioLink - Verificacion de almacenamiento S3 (Neon Storage / MinIO)
# Idempotente: crea el bucket si falta, usa un objeto efimero y lo elimina.
# Delega en verify_s3_storage.py (boto3) y lee las variables AWS_* de .env.
# ==============================================================================

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SCRIPT_PATH="${ROOT_DIR}/infra/scripts/verify_s3_storage.py"
MEDIA_VENV="${ROOT_DIR}/apps/symbiolink-ms-media/.venv"
EXIT_FAIL=1

has_modules() {
  "$1" -I -c "import boto3, dotenv" >/dev/null 2>&1
}

resolve_python() {
  local candidate
  for candidate in "${SYMBIOLINK_PYTHON:-}" \
    "${MEDIA_VENV}/Scripts/python.exe" "${MEDIA_VENV}/bin/python"; do
    if [ -n "${candidate}" ] && [ -x "${candidate}" ] && has_modules "${candidate}"; then
      echo "${candidate}"
      return 0
    fi
  done
  for candidate in python python3; do
    if command -v "${candidate}" >/dev/null 2>&1 && has_modules "${candidate}"; then
      command -v "${candidate}"
      return 0
    fi
  done
  return 1
}

native_path() {
  if command -v cygpath >/dev/null 2>&1; then
    cygpath -w "$1"
  else
    echo "$1"
  fi
}

main() {
  local python_bin
  if ! python_bin="$(resolve_python)"; then
    echo "❌ [FAIL] No hay un Python con boto3 y python-dotenv." >&2
    echo "   Instala: pip install boto3 python-dotenv (o define SYMBIOLINK_PYTHON)." >&2
    exit "${EXIT_FAIL}"
  fi
  exec "${python_bin}" -I -X utf8 "$(native_path "${SCRIPT_PATH}")" "$@"
}

main "$@"
