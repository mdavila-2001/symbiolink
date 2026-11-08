from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest

from plans.domain.models.identifiers import OutboxMessageId
from plans.domain.models.outbox_message import OutboxMessage
from plans.infrastructure.adapters.django_outbox_repository import DjangoOutboxRepository
from plans.infrastructure.persistence.models import OutboxMessageModel

pytestmark = [pytest.mark.integration, pytest.mark.django_db]

BASE_TIME = datetime(2026, 11, 7, 12, 0, tzinfo=UTC)


def message(aggregate_id: str | None = None) -> OutboxMessage:
    aggregate = aggregate_id or str(uuid4())
    return OutboxMessage(
        id=OutboxMessageId(uuid4()),
        aggregate_type="Subscription",
        aggregate_id=aggregate,
        event_type="plan.entitlements.changed",
        payload={"eventType": "plan.entitlements.changed", "payload": {"version": 1, "tier": "PRO"}},
    )


def test_given_a_message_when_appended_then_payload_round_trips_as_json() -> None:
    repository = DjangoOutboxRepository()
    outgoing = message()

    repository.append(outgoing)

    (stored,) = repository.fetch_pending(10)
    assert stored.id == outgoing.id
    assert stored.payload == outgoing.payload
    assert (stored.aggregate_type, stored.event_type, stored.attempts) == (
        "Subscription",
        "plan.entitlements.changed",
        0,
    )


def test_given_messages_of_two_aggregates_when_counted_then_only_the_requested_one() -> None:
    repository = DjangoOutboxRepository()
    account = str(uuid4())
    repository.append(message(account))
    repository.append(message(account))
    repository.append(message())

    assert repository.count_for_aggregate(account) == 2


def test_given_published_and_pending_when_fetched_then_only_pending_in_creation_order() -> None:
    repository = DjangoOutboxRepository()
    first, second, third = message(), message(), message()
    for index, item in enumerate((first, second, third)):
        repository.append(item)
        # created_at defaults to the transaction start (equal inside one test), so spread them.
        OutboxMessageModel.objects.filter(id=item.id).update(
            created_at=BASE_TIME + timedelta(seconds=index)
        )
    repository.mark_published(first.id)

    pending = repository.fetch_pending(10)

    assert [m.id for m in pending] == [second.id, third.id]


def test_given_a_limit_when_fetched_then_the_batch_is_capped() -> None:
    repository = DjangoOutboxRepository()
    for _ in range(3):
        repository.append(message())

    assert len(repository.fetch_pending(2)) == 2


def test_given_a_failed_relay_when_recorded_then_attempts_increase_and_it_stays_pending() -> None:
    repository = DjangoOutboxRepository()
    outgoing = message()
    repository.append(outgoing)

    repository.record_failure(outgoing.id)
    repository.record_failure(outgoing.id)

    (stored,) = repository.fetch_pending(10)
    assert stored.attempts == 2
