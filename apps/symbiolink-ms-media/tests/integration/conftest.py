"""Integration test infrastructure.

A throwaway postgres:16 container receives the *official* DDL
(infra/database/migrations/04_symbiolink_media_db.sql). Django then connects as the DML-only
``media_app_user`` role, exactly like production, so grants and constraints are exercised for real.
When Docker is not reachable every test that needs the database is skipped with the reason.
"""

from collections.abc import Iterator
from dataclasses import dataclass
from pathlib import Path
from typing import Final

import psycopg
import pytest
from django.conf import settings
from django.db import connection, connections
from psycopg import sql
from pytest_django.plugin import DjangoDbBlocker
from testcontainers.community.postgres import PostgresContainer

POSTGRES_IMAGE: Final[str] = "postgres:16"
POSTGRES_PORT: Final[int] = 5432
SUPERUSER: Final[str] = "test"
SUPERUSER_PASSWORD: Final[str] = "test"
DB_NAME: Final[str] = "symbiolink_media_db"
APP_ROLE: Final[str] = "media_app_user"
APP_ROLE_PASSWORD: Final[str] = "media-test-password"
DDL_PATH: Final[Path] = (
    Path(__file__).resolve().parents[4] / "infra" / "database" / "migrations" / "04_symbiolink_media_db.sql"
)


@dataclass(frozen=True)
class ContainerDb:
    host: str
    port: int


@pytest.fixture(scope="session")
def postgres_container() -> Iterator[PostgresContainer]:
    try:
        container = PostgresContainer(
            POSTGRES_IMAGE,
            username=SUPERUSER,
            password=SUPERUSER_PASSWORD,
            dbname=DB_NAME,
            driver=None,
        ).start()
    except Exception as exc:  # docker/requests/urllib3 raise many unrelated types here
        pytest.skip(f"Docker is not available for integration tests: {exc!r}")
    try:
        yield container
    finally:
        container.stop()


def _apply_official_ddl(database: ContainerDb) -> None:
    with psycopg.connect(
        host=database.host,
        port=database.port,
        user=SUPERUSER,
        password=SUPERUSER_PASSWORD,
        dbname=DB_NAME,
        autocommit=True,
        sslmode="disable",
    ) as admin:
        # No parameters => simple protocol, so the multi-statement DDL runs. The content is the
        # repository's own migration, never user input.
        admin.execute(DDL_PATH.read_bytes())
        admin.execute(
            sql.SQL("ALTER ROLE {} WITH LOGIN PASSWORD {}").format(
                sql.Identifier(APP_ROLE), sql.Literal(APP_ROLE_PASSWORD)
            )
        )


@pytest.fixture(scope="session")
def media_schema(postgres_container: PostgresContainer) -> ContainerDb:
    database = ContainerDb(
        host=postgres_container.get_container_host_ip(),
        port=postgres_container.get_exposed_port(POSTGRES_PORT),
    )
    _apply_official_ddl(database)
    return database


@pytest.fixture(scope="session")
def django_db_setup(media_schema: ContainerDb) -> None:
    """Replaces pytest-django's: it must never CREATE DATABASE (the role cannot)."""
    settings.DATABASES["default"].update(
        {
            "NAME": DB_NAME,
            "USER": APP_ROLE,
            "PASSWORD": APP_ROLE_PASSWORD,
            "HOST": media_schema.host,
            "PORT": str(media_schema.port),
            "OPTIONS": {"sslmode": "disable"},
        }
    )
    for open_connection in connections.all(initialized_only=True):
        open_connection.close()


def _wipe() -> None:
    # DELETE, not TRUNCATE: the runtime role has no TRUNCATE grant.
    with connection.cursor() as cursor:
        cursor.execute("DELETE FROM media_core.media_assets")


@pytest.fixture(autouse=True)
def clean_media_tables(django_db_setup: None, django_db_blocker: DjangoDbBlocker) -> Iterator[None]:
    with django_db_blocker.unblock():
        _wipe()
    yield
    with django_db_blocker.unblock():
        _wipe()
