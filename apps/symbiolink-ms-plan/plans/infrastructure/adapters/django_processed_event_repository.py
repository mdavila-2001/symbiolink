from django.db import connection

from plans.domain.models.identifiers import NO_PAYMENT_ID, PaymentId
from plans.domain.models.inbox_event import InboxEvent, InboxRegistration
from plans.domain.ports.processed_event_repository import ProcessedEventRepository

INSERT_INBOX_SQL = """
    INSERT INTO plan_infra.inbox_events (event_id, event_type, payment_id)
    VALUES (%s, %s, %s)
    ON CONFLICT (event_id) DO NOTHING
"""
HAS_PAYMENT_EVENT_SQL = """
    SELECT EXISTS (
        SELECT 1
        FROM plan_infra.inbox_events
        WHERE payment_id = %s AND event_type = ANY(%s)
    )
"""
INSERTED_ONE_ROW = 1


class DjangoProcessedEventRepository(ProcessedEventRepository):
    def register_if_new(self, event: InboxEvent) -> InboxRegistration:
        payment_id = None if event.payment_id == NO_PAYMENT_ID else event.payment_id
        with connection.cursor() as cursor:
            cursor.execute(INSERT_INBOX_SQL, (event.event_id, event.event_type, payment_id))
            if cursor.rowcount == INSERTED_ONE_ROW:
                return InboxRegistration.REGISTERED
        return InboxRegistration.DUPLICATE

    def has_payment_event(self, payment_id: PaymentId, event_types: frozenset[str]) -> bool:
        if payment_id == NO_PAYMENT_ID or not event_types:
            return False
        with connection.cursor() as cursor:
            cursor.execute(HAS_PAYMENT_EVENT_SQL, (payment_id, list(event_types)))
            row = cursor.fetchone()
            return bool(row and row[0])
