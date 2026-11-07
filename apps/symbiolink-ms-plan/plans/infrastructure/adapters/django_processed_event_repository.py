from django.db import connection

from plans.domain.models.inbox_event import InboxEvent, InboxRegistration
from plans.domain.ports.processed_event_repository import ProcessedEventRepository

INSERT_INBOX_SQL = """
    INSERT INTO plan_infra.inbox_events (event_id, event_type)
    VALUES (%s, %s)
    ON CONFLICT (event_id) DO NOTHING
"""
INSERTED_ONE_ROW = 1


class DjangoProcessedEventRepository(ProcessedEventRepository):
    def register_if_new(self, event: InboxEvent) -> InboxRegistration:
        with connection.cursor() as cursor:
            cursor.execute(INSERT_INBOX_SQL, (event.event_id, event.event_type))
            if cursor.rowcount == INSERTED_ONE_ROW:
                return InboxRegistration.REGISTERED
        return InboxRegistration.DUPLICATE
