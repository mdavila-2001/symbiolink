import json
from datetime import UTC, datetime
from uuid import uuid4

import pytest

from plans.application.dto.apply_payment_result_command import PaymentOutcome
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.subscription import NO_PAYMENT_OCCURRED_AT
from plans.infrastructure.messaging.inbox_message_handler import MalformedMessage
from plans.infrastructure.messaging.payment_result_message import parse_payment_result


def body(**overrides: object) -> bytes:
    message: dict[str, object] = {
        "eventId": str(uuid4()),
        "eventType": "payment.succeeded",
        "paymentId": str(uuid4()),
        "accountId": str(uuid4()),
        "planCode": "ULTRA",
        "billingPeriod": "ANNUAL",
        "amountMinor": 29900,
        "currency": "USD",
        "status": "SUCCEEDED",
        "occurredAt": "2026-11-16T20:15:00Z",
    }
    message.update(overrides)
    return json.dumps(message).encode()


def test_given_succeeded_event_when_parse_then_command_has_outcome_plan_and_occurred_at() -> None:
    command = parse_payment_result(body())

    assert command.outcome is PaymentOutcome.SUCCEEDED
    assert command.plan is PlanTier.ULTRA
    assert command.event_type == "payment.succeeded"
    assert command.occurred_at == datetime(2026, 11, 16, 20, 15, tzinfo=UTC)


def test_given_legacy_enterprise_plan_code_when_parse_then_maps_to_ultra() -> None:
    command = parse_payment_result(body(planCode="ENTERPRISE"))

    assert command.plan is PlanTier.ULTRA


def test_given_legacy_event_without_occurred_at_when_parse_then_no_payment_occurred_at() -> None:
    command = parse_payment_result(body(occurredAt=None))

    assert command.occurred_at is NO_PAYMENT_OCCURRED_AT


def test_given_failed_event_when_parse_then_failed_outcome() -> None:
    command = parse_payment_result(body(eventType="payment.failed", planCode="PRO"))

    assert command.outcome is PaymentOutcome.FAILED
    assert command.plan is PlanTier.PRO


def test_given_refunded_event_when_parse_then_refunded_outcome() -> None:
    raw = body(
        eventType="payment.refunded",
        planCode="PRO",
        amountMinor=999,
        refundedAmountMinor=666,
        status="REFUNDED",
    )

    command = parse_payment_result(raw)

    assert command.outcome is PaymentOutcome.REFUNDED
    assert command.plan is PlanTier.PRO
    assert command.event_type == "payment.refunded"


@pytest.mark.parametrize(
    "raw",
    [
        b"not json",
        b"[]",
        body(eventId="nope"),
        body(paymentId="not-a-uuid"),
        body(accountId=None),
        body(eventType="payment.unknown"),
        body(eventType="payment.refunded", status="REFUNDED"),
        body(eventType="payment.refunded", refundedAmountMinor=0, status="REFUNDED"),
        body(eventType="payment.refunded", refundedAmountMinor=True, status="REFUNDED"),
        body(
            eventType="payment.refunded",
            amountMinor=999,
            refundedAmountMinor=1000,
            status="REFUNDED",
        ),
        body(
            eventType="payment.refunded",
            amountMinor=999,
            refundedAmountMinor=666,
            status="SUCCEEDED",
        ),
        body(planCode="BASICO"),
        body(planCode="GOLD"),
        body(planCode=""),
        body(occurredAt="not-a-timestamp"),
        body(occurredAt="2026-11-16T20:15:00"),
        body(occurredAt=12345),
    ],
)
def test_given_unusable_message_when_parse_then_malformed(raw: bytes) -> None:
    with pytest.raises(MalformedMessage):
        parse_payment_result(raw)
