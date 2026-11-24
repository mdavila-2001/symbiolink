"""Integration test infrastructure.

A throwaway postgres:16 container receives the *official* DDL
(infra/database/migrations/03_symbiolink_plan_db.sql). Django then connects as
the DML-only ``plan_app_user`` role, exactly like production, so grants and
constraints are exercised for real. When Docker is not reachable every test that
needs the database is skipped with the reason instead of failing.
"""

import json
from collections.abc import Iterator
from dataclasses import dataclass
from pathlib import Path
from typing import Final

import pika
import psycopg
import pytest
from django.conf import settings
from django.db import connections
from psycopg import sql
from testcontainers.community.postgres import PostgresContainer
from testcontainers.community.rabbitmq import RabbitMqContainer

POSTGRES_IMAGE: Final[str] = "postgres:16"
# Same image as infra/docker/docker-compose.yml, so the broker behaves like the real one.
RABBITMQ_IMAGE: Final[str] = "rabbitmq:3.13-management-alpine"
RABBITMQ_PORT: Final[int] = 5672
RABBITMQ_URL_TEMPLATE: Final[str] = "amqp://guest:guest@{host}:{port}/%2F"
POSTGRES_PORT: Final[int] = 5432
SUPERUSER: Final[str] = "test"
SUPERUSER_PASSWORD: Final[str] = "test"
DB_NAME: Final[str] = "symbiolink_plan_db"
APP_ROLE: Final[str] = "plan_app_user"
APP_ROLE_PASSWORD: Final[str] = "plan-test-password"
INFRA_ROOT: Final[Path] = Path(__file__).resolve().parents[3] / "infra"
DDL_PATH: Final[Path] = INFRA_ROOT / "database" / "migrations" / "03_symbiolink_plan_db.sql"
RABBITMQ_DEFINITIONS: Final[Path] = INFRA_ROOT / "rabbitmq" / "definitions.json"


@dataclass(frozen=True)
class ContainerDb:
    host: str
    port: int


@pytest.fixture(scope="session")
def postgres_container() -> Iterator[PostgresContainer]:
    try:
        # The docker client is created in the constructor, so it belongs in the try too.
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
    ) as connection:
        # No parameters => psycopg uses the simple protocol, so the multi-statement DDL runs.
        # bytes is an accepted query type, which keeps psycopg's LiteralString typing happy
        # without a cast: the content is the repository's own migration, never user input.
        connection.execute(DDL_PATH.read_bytes())
        connection.execute(
            sql.SQL("ALTER ROLE {} WITH LOGIN PASSWORD {}").format(
                sql.Identifier(APP_ROLE), sql.Literal(APP_ROLE_PASSWORD)
            )
        )


@pytest.fixture(scope="session")
def plan_schema(postgres_container: PostgresContainer) -> ContainerDb:
    database = ContainerDb(
        host=postgres_container.get_container_host_ip(),
        port=postgres_container.get_exposed_port(POSTGRES_PORT),
    )
    _apply_official_ddl(database)
    return database


@pytest.fixture(scope="session")
def django_db_setup(plan_schema: ContainerDb) -> None:
    """Replaces pytest-django's: it must never CREATE DATABASE (the role cannot)."""
    # Updated in place: connections.settings is the very same dict object.
    settings.DATABASES["default"].update(
        {
            "NAME": DB_NAME,
            "USER": APP_ROLE,
            "PASSWORD": APP_ROLE_PASSWORD,
            "HOST": plan_schema.host,
            "PORT": str(plan_schema.port),
            "OPTIONS": {"sslmode": "disable"},
        }
    )
    for connection in connections.all(initialized_only=True):
        connection.close()


@dataclass(frozen=True)
class BrokerEndpoint:
    amqp_url: str


def _declare_topology(amqp_url: str) -> None:
    """Declares exactly what infra/rabbitmq/definitions.json declares at broker boot.

    The services never declare topology; the test broker plays the role of that file.
    """
    definitions = json.loads(RABBITMQ_DEFINITIONS.read_text(encoding="utf-8"))
    connection = pika.BlockingConnection(pika.URLParameters(amqp_url))
    try:
        channel = connection.channel()
        for exchange in definitions["exchanges"]:
            channel.exchange_declare(
                exchange["name"], exchange_type=exchange["type"], durable=exchange["durable"]
            )
        for queue in definitions["queues"]:
            channel.queue_declare(
                queue["name"], durable=queue["durable"], arguments=queue.get("arguments")
            )
        for binding in definitions["bindings"]:
            channel.queue_bind(
                binding["destination"], binding["source"], routing_key=binding["routing_key"]
            )
    finally:
        connection.close()


@pytest.fixture(scope="session")
def rabbitmq_broker() -> Iterator[BrokerEndpoint]:
    try:
        container = RabbitMqContainer(RABBITMQ_IMAGE).start()
    except Exception as exc:  # docker/requests/urllib3 raise many unrelated types here
        pytest.skip(f"Docker is not available for the RabbitMQ tests: {exc!r}")
    try:
        endpoint = BrokerEndpoint(
            RABBITMQ_URL_TEMPLATE.format(
                host=container.get_container_host_ip(),
                port=container.get_exposed_port(RABBITMQ_PORT),
            )
        )
        _declare_topology(endpoint.amqp_url)
        yield endpoint
    finally:
        container.stop()
