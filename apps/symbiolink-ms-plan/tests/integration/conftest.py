from collections.abc import Iterator

import pytest
from django.db import connection
from pytest_django.plugin import DjangoDbBlocker

DELETE_STATEMENTS = (
    "DELETE FROM plan_infra.outbox_messages",
    "DELETE FROM plan_infra.inbox_events",
    "DELETE FROM plan_core.subscriptions",
)

RESTORE_PLAN_FEATURE_LIMITS_SQL = """
    UPDATE plan_core.plan_features AS pf
    SET enabled = seed.enabled,
        limit_value = seed.limit_value
    FROM (
        VALUES
            ('BASICO', 'MAX_PROFILES', TRUE, 1),
            ('BASICO', 'MAX_ACTIVE_LINKS', TRUE, 5),
            ('BASICO', 'MAX_CUSTOM_TEMPLATES', FALSE, 0),
            ('PRO', 'MAX_PROFILES', TRUE, 10),
            ('PRO', 'MAX_ACTIVE_LINKS', TRUE, NULL::INT),
            ('PRO', 'MAX_CUSTOM_TEMPLATES', TRUE, 1),
            ('ULTRA', 'MAX_PROFILES', TRUE, 20),
            ('ULTRA', 'MAX_ACTIVE_LINKS', TRUE, NULL::INT),
            ('ULTRA', 'MAX_CUSTOM_TEMPLATES', TRUE, 5)
    ) AS seed(tier, code, enabled, limit_value)
    JOIN plan_core.plan_definitions AS pd ON pd.code = seed.tier
    WHERE pf.plan_definition_id = pd.id AND pf.code = seed.code
"""


def _wipe() -> None:
    # DELETE, not TRUNCATE: the runtime role has no TRUNCATE grant, and Django's
    # flush ignores unmanaged tables, so this is the only cleanup that works.
    with connection.cursor() as cursor:
        for statement in DELETE_STATEMENTS:
            cursor.execute(statement)
        cursor.execute(RESTORE_PLAN_FEATURE_LIMITS_SQL)


@pytest.fixture(autouse=True)
def clean_plan_tables(
    django_db_setup: None, django_db_blocker: DjangoDbBlocker
) -> Iterator[None]:
    with django_db_blocker.unblock():
        _wipe()
    yield
    with django_db_blocker.unblock():
        _wipe()
