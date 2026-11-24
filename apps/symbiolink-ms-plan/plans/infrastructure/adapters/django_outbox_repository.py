import json
from collections.abc import Sequence

from django.db import connection

from plans.domain.models.identifiers import OutboxMessageId
from plans.domain.models.outbox_message import OutboxMessage
from plans.domain.ports.outbox_repository import OutboxRepository
from plans.infrastructure.persistence.mappers import to_outbox_message
from plans.infrastructure.persistence.models import OutboxMessageModel

INSERT_OUTBOX_SQL = """
    INSERT INTO plan_infra.outbox_messages
        (id, aggregate_type, aggregate_id, event_type, payload)
    VALUES (%s, %s, %s, %s, %s::jsonb)
"""
MARK_PUBLISHED_SQL = """
    UPDATE plan_infra.outbox_messages SET published_at = CURRENT_TIMESTAMP WHERE id = %s
"""
RECORD_FAILURE_SQL = """
    UPDATE plan_infra.outbox_messages SET attempts = attempts + 1 WHERE id = %s
"""


class DjangoOutboxRepository(OutboxRepository):
    def append(self, message: OutboxMessage) -> None:
        parameters = (
            message.id,
            message.aggregate_type,
            message.aggregate_id,
            message.event_type,
            json.dumps(message.payload),
        )
        with connection.cursor() as cursor:
            cursor.execute(INSERT_OUTBOX_SQL, parameters)

    def count_for_aggregate(self, aggregate_id: str) -> int:
        return OutboxMessageModel.objects.filter(aggregate_id=aggregate_id).count()

    def fetch_pending(self, limit: int) -> Sequence[OutboxMessage]:
        # SKIP LOCKED lets several relays run side by side without sending twice.
        pending = (
            OutboxMessageModel.objects.select_for_update(skip_locked=True)
            .filter(published_at__isnull=True)
            .order_by("created_at")[:limit]
        )
        return [to_outbox_message(row) for row in pending]

    def mark_published(self, message_id: OutboxMessageId) -> None:
        with connection.cursor() as cursor:
            cursor.execute(MARK_PUBLISHED_SQL, (message_id,))

    def record_failure(self, message_id: OutboxMessageId) -> None:
        with connection.cursor() as cursor:
            cursor.execute(RECORD_FAILURE_SQL, (message_id,))
