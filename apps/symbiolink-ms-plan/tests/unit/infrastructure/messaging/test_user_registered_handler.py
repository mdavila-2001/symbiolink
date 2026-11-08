import json
from uuid import uuid4

from plans.application.use_cases.provision_basic_subscription_use_case import (
    ProvisionBasicSubscriptionUseCase,
    ProvisioningPorts,
)
from plans.domain.models.identifiers import AccountId
from plans.domain.ports.processed_event_repository import ProcessedEventRepository
from plans.infrastructure.messaging.amqp_types import InboundMessage
from plans.infrastructure.messaging.retry_policy import RetryPolicy
from plans.infrastructure.messaging.user_registered_handler import (
    UserRegisteredMessageHandler,
)
from tests.fakes.messaging import FlakyProcessedEventRepository, RecordingChannel
from tests.fakes.repositories import (
    PRO_PLAN,
    InMemoryPlanDefinitionRepository,
    InMemoryProcessedEventRepository,
    InMemorySubscriptionRepository,
    RecordingUnitOfWork,
)

NO_WAIT = RetryPolicy(max_attempts=3, backoff_seconds=0.0)
TAG = 7


def message(event_id: str | None = None, account_id: str | None = None) -> InboundMessage:
    account = account_id or str(uuid4())
    body = {
        "eventId": event_id or str(uuid4()),
        "eventType": "identity.user.registered",
        "payload": {"accountId": account},
    }
    return InboundMessage(delivery_tag=TAG, body=json.dumps(body).encode())


class Harness:
    def __init__(
        self,
        inbox: ProcessedEventRepository | None = None,
        plans: InMemoryPlanDefinitionRepository | None = None,
    ) -> None:
        self.subscriptions = InMemorySubscriptionRepository()
        self.channel = RecordingChannel()
        use_case = ProvisionBasicSubscriptionUseCase(
            ProvisioningPorts(
                inbox=inbox or InMemoryProcessedEventRepository(),
                plan_definitions=plans or InMemoryPlanDefinitionRepository(),
                subscriptions=self.subscriptions,
                unit_of_work=RecordingUnitOfWork(),
            )
        )
        self.handler = UserRegisteredMessageHandler(use_case, NO_WAIT)


def test_given_valid_message_when_handle_then_subscription_created_and_acked() -> None:
    harness = Harness()
    request = message()

    harness.handler.handle(harness.channel, request)

    assert len(harness.subscriptions.by_account) == 1
    assert harness.channel.acked == [TAG]
    assert harness.channel.nacked == []


def test_given_redelivered_event_when_handle_twice_then_one_subscription_and_two_acks() -> None:
    harness = Harness()
    request = message()

    harness.handler.handle(harness.channel, request)
    harness.handler.handle(harness.channel, request)

    assert len(harness.subscriptions.by_account) == 1
    assert harness.channel.acked == [TAG, TAG]


def test_given_invalid_json_when_handle_then_nacked_without_requeue_and_nothing_created() -> None:
    harness = Harness()

    harness.handler.handle(harness.channel, InboundMessage(TAG, b"{broken"))

    assert harness.channel.nacked == [(TAG, False)]
    assert harness.channel.acked == []
    assert harness.subscriptions.by_account == {}


def test_given_message_without_account_id_when_handle_then_nacked_without_requeue() -> None:
    harness = Harness()
    body = json.dumps({"eventId": str(uuid4()), "payload": {}}).encode()

    harness.handler.handle(harness.channel, InboundMessage(TAG, body))

    assert harness.channel.nacked == [(TAG, False)]


def test_given_two_transient_failures_then_success_when_handle_then_three_attempts_and_ack() -> None:
    inbox = FlakyProcessedEventRepository(InMemoryProcessedEventRepository(), failures=2)
    harness = Harness(inbox=inbox)

    harness.handler.handle(harness.channel, message())

    assert inbox.calls == 3
    assert harness.channel.acked == [TAG]
    assert len(harness.subscriptions.by_account) == 1


def test_given_persistent_transient_failure_when_handle_then_gives_up_and_nacks_without_requeue() -> None:
    inbox = FlakyProcessedEventRepository(InMemoryProcessedEventRepository(), failures=99)
    harness = Harness(inbox=inbox)

    harness.handler.handle(harness.channel, message())

    assert inbox.calls == NO_WAIT.max_attempts
    assert harness.channel.nacked == [(TAG, False)]
    assert harness.channel.acked == []


def test_given_missing_basico_definition_when_handle_then_nacked_without_requeue() -> None:
    harness = Harness(plans=InMemoryPlanDefinitionRepository(PRO_PLAN))

    harness.handler.handle(harness.channel, message(account_id=str(AccountId(uuid4()))))

    assert harness.channel.nacked == [(TAG, False)]
    assert harness.subscriptions.by_account == {}
