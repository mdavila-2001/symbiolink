import json
from uuid import UUID, uuid4

import pytest

from plans.container import build_provision_basic_subscription_use_case
from plans.infrastructure.messaging.amqp_types import InboundMessage
from plans.infrastructure.messaging.retry_policy import RetryPolicy
from plans.infrastructure.messaging.user_registered_handler import (
    UserRegisteredMessageHandler,
)
from plans.infrastructure.persistence.models import InboxEventModel, SubscriptionModel
from tests.fakes.messaging import RecordingChannel

pytestmark = [
    pytest.mark.integration,
    pytest.mark.django_db(transaction=True),
]

BASICO_ID = UUID("11111111-1111-1111-1111-111111111111")
TAG = 3


def catalog_message(event_id: UUID, account_id: UUID) -> InboundMessage:
    body = {
        "eventId": str(event_id),
        "eventType": "identity.user.registered",
        "aggregateId": str(account_id),
        "occurredAt": "2026-10-16T04:15:00Z",
        "payload": {"accountId": str(account_id), "email": "developer@symbiolink.io", "role": "ROLE_USER"},
    }
    return InboundMessage(delivery_tag=TAG, body=json.dumps(body).encode())


def handler() -> UserRegisteredMessageHandler:
    return UserRegisteredMessageHandler(
        build_provision_basic_subscription_use_case(), RetryPolicy(max_attempts=1, backoff_seconds=0.0)
    )


def test_given_catalog_message_when_handled_then_inbox_and_basico_subscription_rows_and_ack() -> None:
    event_id, account_id = uuid4(), uuid4()
    channel = RecordingChannel()

    handler().handle(channel, catalog_message(event_id, account_id))

    subscription = SubscriptionModel.objects.get(account_id=account_id)
    assert subscription.plan_definition_id == BASICO_ID
    assert subscription.status == "ACTIVE"
    assert subscription.current_period_end is None
    assert InboxEventModel.objects.filter(event_id=event_id).count() == 1
    assert channel.acked == [TAG]


def test_given_redelivered_message_when_handled_then_no_extra_rows_and_acked_again() -> None:
    event_id, account_id = uuid4(), uuid4()
    channel = RecordingChannel()
    message = catalog_message(event_id, account_id)

    handler().handle(channel, message)
    handler().handle(channel, message)

    assert SubscriptionModel.objects.filter(account_id=account_id).count() == 1
    assert InboxEventModel.objects.filter(event_id=event_id).count() == 1
    assert channel.acked == [TAG, TAG]
