from uuid import uuid4

from django.db import OperationalError

from plans.application.use_cases.relay_outbox_use_case import RelayOutboxPorts, RelayOutboxUseCase
from plans.domain.models.identifiers import OutboxMessageId
from plans.domain.models.outbox_message import OutboxMessage
from plans.domain.ports.outbox_repository import OutboxRepository
from plans.infrastructure.messaging.outbox_relay_worker import OutboxRelayWorker
from tests.fakes.outbox import InMemoryOutboxRepository, RecordingEventPublisher
from tests.fakes.repositories import RecordingUnitOfWork

POLL = 0.25
BATCH = 10


def message() -> OutboxMessage:
    return OutboxMessage(
        id=OutboxMessageId(uuid4()),
        aggregate_type="Subscription",
        aggregate_id=str(uuid4()),
        event_type="plan.entitlements.changed",
        payload={},
    )


class StopAfter:
    def __init__(self, iterations: int) -> None:
        self._remaining = iterations

    def __call__(self) -> bool:
        self._remaining -= 1
        return self._remaining < 0


class Sleeps:
    def __init__(self) -> None:
        self.durations: list[float] = []

    def __call__(self, seconds: float) -> None:
        self.durations.append(seconds)


def worker(outbox: OutboxRepository, publisher: RecordingEventPublisher, sleeps: Sleeps) -> OutboxRelayWorker:
    use_case = RelayOutboxUseCase(RelayOutboxPorts(outbox, publisher, RecordingUnitOfWork()), BATCH)
    return OutboxRelayWorker(use_case, POLL, sleeps)


def test_given_pending_work_when_run_then_it_drains_and_only_sleeps_when_idle() -> None:
    outbox, publisher, sleeps = InMemoryOutboxRepository(), RecordingEventPublisher(), Sleeps()
    outbox.append(message())
    outbox.append(message())

    worker(outbox, publisher, sleeps).run(StopAfter(2))

    assert len(publisher.sent) == 2
    assert sleeps.durations == [POLL]  # iteration 1 relayed both, iteration 2 found nothing


def test_given_an_empty_outbox_when_run_then_it_sleeps_every_cycle() -> None:
    sleeps = Sleeps()

    worker(InMemoryOutboxRepository(), RecordingEventPublisher(), sleeps).run(StopAfter(3))

    assert sleeps.durations == [POLL, POLL, POLL]


class OutageOutbox(InMemoryOutboxRepository):
    def fetch_pending(self, limit: int) -> list[OutboxMessage]:
        raise OperationalError("database went away")


def test_given_a_transient_database_error_when_run_then_the_worker_survives_and_waits() -> None:
    sleeps = Sleeps()

    worker(OutageOutbox(), RecordingEventPublisher(), sleeps).run(StopAfter(2))

    assert sleeps.durations == [POLL, POLL]
