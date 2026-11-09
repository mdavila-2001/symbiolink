"""Django settings for symbiolink-ms-media.

Every value comes from the environment (see ``.env.example``) and has a safe
default, so this module imports cleanly even when no ``.env`` file exists.
"""

import logging.config
import os
import secrets
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent

load_dotenv(BASE_DIR / ".env")

SECRET_KEY_BYTES = 50
DEFAULT_DB_PORT = "5432"
DEFAULT_DB_SSLMODE = "prefer"
DEFAULT_ALLOWED_HOSTS = "localhost,127.0.0.1"
DEFAULT_LOG_LEVEL = "INFO"
DEFAULT_MAX_UPLOAD_BYTES = "5242880"
DEFAULT_BUCKET = "symbiolink-media"
DEFAULT_AWS_REGION = "us-east-2"
TRUE_VALUES = frozenset({"1", "true", "yes", "on"})
# search_path is NOT sent as a startup option: Neon's pooler rejects it. The DDL already
# fixes it on the runtime role (ALTER ROLE media_app_user SET search_path = ...).


def _env(name: str, default: str) -> str:
    return os.environ.get(name, default)


def _env_flag(name: str, default: str) -> bool:
    return _env(name, default).strip().lower() in TRUE_VALUES


def _env_int(name: str, default: str) -> int:
    return int(_env(name, default))


def _env_csv(name: str, default: str) -> list[str]:
    return [item.strip() for item in _env(name, default).split(",") if item.strip()]


def _secret_key() -> str:
    # Nothing is signed by this service, so an ephemeral key is acceptable when
    # none is configured; it must never be hardcoded in the repository.
    configured = _env("DJANGO_SECRET_KEY", "")
    return configured or secrets.token_urlsafe(SECRET_KEY_BYTES)


SECRET_KEY = _secret_key()
DEBUG = _env_flag("DEBUG", "False")
ALLOWED_HOSTS = _env_csv("ALLOWED_HOSTS", DEFAULT_ALLOWED_HOSTS)

INSTALLED_APPS = ["media_assets.apps.MediaAssetsConfig"]

# NOSONAR S4502: stateless JSON API with no cookies or sessions; identity comes
# from the X-Account-Id header injected by the API Gateway, so CSRF does not apply.
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.middleware.common.CommonMiddleware",
]  # NOSONAR

# `check --deploy` advice that does not apply to an internal JSON API: it serves no
# HTML and only the Gateway reaches it, which also terminates TLS.
SILENCED_SYSTEM_CHECKS = [
    "security.W002",
    "security.W003",
    "security.W004",
    "security.W008",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"
APPEND_SLASH = False
TEMPLATES: list[dict[str, object]] = []

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": _env("DB_NAME", "symbiolink_media_db"),
        "USER": _env("DB_USER", "media_app_user"),
        "PASSWORD": _env("DB_PASSWORD", ""),
        "HOST": _env("DB_HOST", "localhost"),
        "PORT": _env("DB_PORT", DEFAULT_DB_PORT),
        "OPTIONS": {"sslmode": _env("DB_SSLMODE", DEFAULT_DB_SSLMODE)},
    }
}
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

MAX_UPLOAD_SIZE_BYTES = _env_int("MAX_UPLOAD_SIZE_BYTES", DEFAULT_MAX_UPLOAD_BYTES)
AWS_STORAGE_BUCKET_NAME = _env("AWS_STORAGE_BUCKET_NAME", DEFAULT_BUCKET)
AWS_ENDPOINT_URL_S3 = _env("AWS_ENDPOINT_URL_S3", "")
AWS_REGION = _env("AWS_REGION", DEFAULT_AWS_REGION)

LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
USE_TZ = True

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "root": {"handlers": ["console"], "level": _env("LOG_LEVEL", DEFAULT_LOG_LEVEL)},
}
logging.config.dictConfig(LOGGING)
