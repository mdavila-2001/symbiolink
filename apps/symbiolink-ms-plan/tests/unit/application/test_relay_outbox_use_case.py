from uuid import uuid4

from plans.application.use_cases.relay_outbox_use_case import RelayOutboxPorts, RelayOutboxUseCase
from plans.domain.models.identifiers import OutboxMessageId
from plans.domain.models.outbox_message import OutboxMessage
from tests.fakes.outbox import InMemoryOutboxRepository, RecordingEventPublisher
from tests.fakes.repositories import RecordingUnitOfWork

BATCH = 3


def message(event_type: str = "plan.entitlements.changed") -> OutboxMessage:
    return OutboxMessage(
        id=OutboxMessageId(uuid4()),
        aggregate_type="Subscription",
        aggregate_id=str(uuid4()),
        event_type=event_type,
        payload={"eventType": event_type},
    )


def build(
    outbox: InMemoryOutboxRepository, publisher: RecordingEventPublisher
) -> tuple[RelayOutboxUseCase, RecordingUnitOfWork]:
    unit_of_work = RecordingUnitOfWork()
    use_case = RelayOutboxUseCase(RelayOutboxPorts(outbox, publisher, unit_of_work), BATCH)
    return use_case, unit_of_work


def test_given_pending_messages_when_relayed_then_each_is_published_in_order_and_marked() -> None:
    outbox, publisher = InMemoryOutboxRepository(), RecordingEventPublisher()
    first, second = message(), message()
    outbox.append(first)
    outbox.append(second)
    use_case, unit_of_work = build(outbox, publisher)

    relayed = use_case.execute()

    assert relayed == 2
    assert publisher.sent == [first, second]
    assert outbox.published == {first.id, second.id}
    assert (unit_of_work.entered, unit_of_work.exited) == (1, 1)


def test_given_nothing_pending_when_relayed_then_zero_and_nothing_is_published() -> None:
    publisher = RecordingEventPublisher()
    use_case, _ = build(InMemoryOutboxRepository(), publisher)

    assert use_case.execute() == 0
    assert publisher.sent == []


def test_given_more_pending_than_the_batch_when_relayed_then_only_one_batch_goes_out() -> None:
    outbox, publisher = InMemoryOutboxRepository(), RecordingEventPublisher()
    for _ in range(BATCH + 2):
        outbox.append(message())
    use_case, _ = build(outbox, publisher)

    assert use_case.execute() == BATCH
    assert len(outbox.published) == BATCH


def test_given_the_broker_fails_midway_when_relayed_then_it_stops_and_keeps_order() -> None:
    outbox, publisher = InMemoryOutboxRepository(), RecordingEventPublisher(accept=1)
    first, second, third = message(), message(), message()
    for item in (first, second, third):
        outbox.append(item)
    use_case, _ = build(outbox, publisher)

    relayed = use_case.execute()

    assert relayed == 1
    assert outbox.published == {first.id}
    assert outbox.attempts_of(second.id) == 1
    assert outbox.attempts_of(third.id) == 0


def test_given_a_published_message_when_relayed_again_then_it_is_not_sent_twice() -> None:
    outbox, publisher = InMemoryOutboxRepository(), RecordingEventPublisher()
    outbox.append(message())
    use_case, _ = build(outbox, publisher)

    use_case.execute()
    use_case.execute()

    assert len(publisher.sent) == 1
