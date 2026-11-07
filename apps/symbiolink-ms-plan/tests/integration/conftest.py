from collections.abc import Iterator

import pytest
from pytest_django.plugin import DjangoDbBlocker
from django.db import connection

DELETE_STATEMENTS = (
    "DELETE FROM plan_infra.inbox_events",
    "DELETE FROM plan_core.subscriptions",
)


def _wipe() -> None:
    # DELETE, not TRUNCATE: the runtime role has no TRUNCATE grant, and Django's
    # flush ignores unmanaged tables, so this is the only cleanup that works.
    with connection.cursor() as cursor:
        for statement in DELETE_STATEMENTS:
            cursor.execute(statement)


@pytest.fixture(autouse=True)
def clean_plan_tables(
    django_db_setup: None, django_db_blocker: DjangoDbBlocker
) -> Iterator[None]:
    with django_db_blocker.unblock():
        _wipe()
    yield
    with django_db_blocker.unblock():
        _wipe()
