"""Django settings for symbiolink-ms-plan.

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
DEFAULT_AMQP_URL = "amqp://guest:guest@localhost:5672/%2Fsymbiolink"
DEFAULT_USER_REGISTERED_QUEUE = "plan.user-registered.queue"
DEFAULT_LOG_LEVEL = "INFO"
TRUE_VALUES = frozenset({"1", "true", "yes", "on"})
# The runtime role has its search_path fixed in the DDL; sending it again keeps
# the ORM (which emits unqualified table names) correct for any other role.
SEARCH_PATH_OPTION = "-c search_path=plan_core,plan_infra,extensions"


def _env(name: str, default: str) -> str:
    return os.environ.get(name, default)


def _env_flag(name: str, default: str) -> bool:
    return _env(name, default).strip().lower() in TRUE_VALUES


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

INSTALLED_APPS = ["plans.apps.PlansConfig"]

# NOSONAR S4502: stateless JSON API with no cookies or sessions; identity comes
# from the X-Account-Id header injected by the API Gateway, so CSRF does not apply.
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.middleware.common.CommonMiddleware",
]  # NOSONAR

# `check --deploy` advice that does not apply to an internal JSON API: it serves no
# HTML (X-Frame-Options, CSRF) and only the Gateway reaches it, which is also what
# terminates TLS (HSTS, SSL redirect). SECRET_KEY and DEBUG warnings stay visible on purpose.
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
        "NAME": _env("DB_NAME", "symbiolink_plan_db"),
        "USER": _env("DB_USER", "plan_app_user"),
        "PASSWORD": _env("DB_PASSWORD", ""),
        "HOST": _env("DB_HOST", "localhost"),
        "PORT": _env("DB_PORT", DEFAULT_DB_PORT),
        "OPTIONS": {
            "sslmode": _env("DB_SSLMODE", DEFAULT_DB_SSLMODE),
            "options": SEARCH_PATH_OPTION,
        },
    }
}
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

AMQP_URL = _env("AMQP_URL", DEFAULT_AMQP_URL)
RABBITMQ_QUEUE_USER_REGISTERED = _env(
    "RABBITMQ_QUEUE_USER_REGISTERED", DEFAULT_USER_REGISTERED_QUEUE
)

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
