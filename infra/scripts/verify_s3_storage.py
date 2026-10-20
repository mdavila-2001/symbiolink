"""Verificacion idempotente de Neon Storage S3 (o MinIO) para SymbioLink.

Pasos: variables -> bucket -> PutObject -> URL prefirmada (900 s) -> GET ->
sonda de lectura publica -> limpieza. Nunca imprime valores secretos.
Neon implementa DeleteObject como borrado logico (soft delete).
"""
from __future__ import annotations

import os
import secrets
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import TYPE_CHECKING, Any
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

import boto3
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError
from dotenv import load_dotenv

if TYPE_CHECKING:
    from mypy_boto3_s3 import S3Client

PRESIGNED_URL_TTL_SECONDS = 900
HTTP_OK = 200
HTTP_FORBIDDEN = 403
HTTP_TIMEOUT_SECONDS = 30
EXIT_OK = 0
EXIT_FAIL = 1
KEY_BYTES = 16
REQUIRED_VARIABLES = (
    "AWS_ENDPOINT_URL_S3",
    "AWS_ACCESS_KEY_ID",
    "AWS_SECRET_ACCESS_KEY",
    "AWS_REGION",
    "AWS_STORAGE_BUCKET_NAME",
)
MISSING_BUCKET_CODES = {"404", "NoSuchBucket"}
DENIED_CODES = {"403", "AccessDenied"}
REDIRECT_CODES = {"301", "PermanentRedirect"}
ROOT_DIR = Path(__file__).resolve().parents[2]


@dataclass(frozen=True)
class ObjectRef:
    """Ubicacion inmutable de un objeto en el bucket."""

    bucket: str
    key: str


class VerificationError(Exception):
    """Fallo controlado de verificacion con mensaje apto para el usuario."""


def report(level: str, message: str) -> None:
    icons = {"PASS": "✅", "FAIL": "❌", "INFO": "ℹ️", "WARN": "⚠️"}
    print(f"{icons[level]} [{level}] {message}")


def load_settings() -> dict[str, str]:
    load_dotenv(ROOT_DIR / ".env", override=False)
    missing = [name for name in REQUIRED_VARIABLES if not os.environ.get(name)]
    if missing:
        raise VerificationError("Variables S3 faltantes: " + ", ".join(missing))
    return {name: os.environ[name] for name in REQUIRED_VARIABLES}


def build_client(settings: dict[str, str]) -> S3Client:
    config = Config(signature_version="s3v4", s3={"addressing_style": "path"})
    return boto3.client(
        "s3",
        endpoint_url=settings["AWS_ENDPOINT_URL_S3"],
        region_name=settings["AWS_REGION"],
        aws_access_key_id=settings["AWS_ACCESS_KEY_ID"],
        aws_secret_access_key=settings["AWS_SECRET_ACCESS_KEY"],
        config=config,
    )


def error_code(error: ClientError) -> str:
    return str(error.response.get("Error", {}).get("Code", ""))


def create_bucket(client: S3Client, bucket: str) -> None:
    try:
        # Sin LocationConstraint: los buckets de Neon son por branch.
        client.create_bucket(Bucket=bucket)
    except ClientError as error:
        raise VerificationError(
            f"No se pudo crear el bucket ({error_code(error)}); "
            "verifica que el storage este habilitado en el branch"
        ) from error
    report("PASS", f"Bucket '{bucket}' creado")


def ensure_bucket(client: S3Client, bucket: str) -> None:
    try:
        client.head_bucket(Bucket=bucket)
    except ClientError as error:
        code = error_code(error)
        if code in MISSING_BUCKET_CODES:
            return create_bucket(client, bucket)
        if code in DENIED_CODES:
            raise VerificationError("Credencial sin scope storage o bucket de otro branch") from error
        if code in REDIRECT_CODES:
            raise VerificationError("Endpoint o region incorrectos") from error
        raise VerificationError(f"head_bucket fallo con codigo {code}") from error
    report("PASS", f"Bucket '{bucket}' existe")


def http_get(url: str) -> tuple[int, bytes]:
    try:
        with urlopen(Request(url), timeout=HTTP_TIMEOUT_SECONDS) as response:
            return int(response.status), bytes(response.read())
    except HTTPError as error:
        return int(error.code), b""
    except URLError as error:
        raise VerificationError(f"GET sin respuesta: {error.reason}") from error


def verify_presigned_download(client: S3Client, ref: ObjectRef, payload: bytes) -> None:
    url = client.generate_presigned_url(
        "get_object",
        Params={"Bucket": ref.bucket, "Key": ref.key},
        ExpiresIn=PRESIGNED_URL_TTL_SECONDS,
    )
    status, body = http_get(url)
    safe_url = urlsplit(url)._replace(query="").geturl()
    if status != HTTP_OK or body != payload:
        hint = " (revisa AWS_REGION)" if status == HTTP_FORBIDDEN else ""
        raise VerificationError(f"GET prefirmado devolvio HTTP {status}{hint}")
    report("PASS", f"URL prefirmada valida por {PRESIGNED_URL_TTL_SECONDS} s: {safe_url}")


def probe_public_read(settings: dict[str, str], key: str) -> None:
    endpoint = settings["AWS_ENDPOINT_URL_S3"].rstrip("/")
    status, _ = http_get(f"{endpoint}/{settings['AWS_STORAGE_BUCKET_NAME']}/{key}")
    mode = "public_read" if status == HTTP_OK else "private"
    report("INFO", f"Lectura sin firma: HTTP {status} (bucket {mode})")


def cleanup_object(client: S3Client, ref: ObjectRef) -> None:
    try:
        client.delete_object(Bucket=ref.bucket, Key=ref.key)
        report("PASS", "Objeto efimero eliminado")
    except (ClientError, BotoCoreError) as error:
        report("WARN", f"No se pudo eliminar el objeto efimero: {type(error).__name__}")


def run_checks(settings: dict[str, str]) -> None:
    client = build_client(settings)
    bucket = settings["AWS_STORAGE_BUCKET_NAME"]
    ensure_bucket(client, bucket)
    ref = ObjectRef(bucket, f"healthcheck/{secrets.token_hex(KEY_BYTES)}.txt")
    payload = secrets.token_bytes(KEY_BYTES)
    try:
        client.put_object(Bucket=ref.bucket, Key=ref.key, Body=payload)
        report("PASS", "PutObject correcto")
        verify_presigned_download(client, ref, payload)
        probe_public_read(settings, ref.key)
    finally:
        cleanup_object(client, ref)


def configure_output() -> None:
    reconfigure: Any
    for stream in (sys.stdout, sys.stderr):
        reconfigure = getattr(stream, "reconfigure", None)
        if reconfigure is not None:
            reconfigure(encoding="utf-8", errors="replace")


def main() -> int:
    configure_output()
    try:
        run_checks(load_settings())
    except VerificationError as error:
        report("FAIL", str(error))
        return EXIT_FAIL
    except (ClientError, BotoCoreError) as error:
        report("FAIL", f"Error de cliente S3: {type(error).__name__}")
        return EXIT_FAIL
    report("PASS", "Verificacion de storage S3 completada")
    return EXIT_OK


if __name__ == "__main__":
    sys.exit(main())
