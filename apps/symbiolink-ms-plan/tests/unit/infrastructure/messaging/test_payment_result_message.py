import json
from uuid import uuid4

import pytest

from plans.application.dto.apply_payment_result_command import PaymentOutcome
from plans.domain.models.plan_tier import PlanTier
from plans.infrastructure.messaging.inbox_message_handler import MalformedMessage
from plans.infrastructure.messaging.payment_result_message import parse_payment_result


def body(**overrides: object) -> bytes:
    message: dict[str, object] = {
        "eventId": str(uuid4()),
        "eventType": "payment.succeeded",
        "paymentId": str(uuid4()),
        "accountId": str(uuid4()),
        "planCode": "ENTERPRISE",
        "billingPeriod": "ANNUAL",
        "amountMinor": 29900,
        "currency": "USD",
        "status": "SUCCEEDED",
    }
    message.update(overrides)
    return json.dumps(message).encode()


def test_given_succeeded_event_when_parse_then_command_has_outcome_and_plan() -> None:
    command = parse_payment_result(body())

    assert command.outcome is PaymentOutcome.SUCCEEDED
    assert command.plan is PlanTier.ENTERPRISE
    assert command.event_type == "payment.succeeded"


def test_given_failed_event_when_parse_then_failed_outcome() -> None:
    command = parse_payment_result(body(eventType="payment.failed", planCode="PRO"))

    assert command.outcome is PaymentOutcome.FAILED
    assert command.plan is PlanTier.PRO


@pytest.mark.parametrize(
    "raw",
    [
        b"not json",
        b"[]",
        body(eventId="nope"),
        body(accountId=None),
        body(eventType="payment.refunded"),
        body(planCode="BASICO"),
        body(planCode="GOLD"),
        body(planCode=""),
    ],
)
def test_given_unusable_message_when_parse_then_malformed(raw: bytes) -> None:
    with pytest.raises(MalformedMessage):
        parse_payment_result(raw)
