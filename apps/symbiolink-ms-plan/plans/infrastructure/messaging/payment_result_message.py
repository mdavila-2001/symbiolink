import json
from collections.abc import Mapping
from datetime import UTC, datetime
from typing import Final
from uuid import UUID

from plans.application.dto.apply_payment_result_command import (
    ApplyPaymentResultCommand,
    PaymentOutcome,
)
from plans.domain.models.identifiers import AccountId, EventId, PaymentId
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.subscription import NO_PAYMENT_OCCURRED_AT
from plans.infrastructure.messaging.inbox_message_handler import MalformedMessage

OUTCOMES: Final[Mapping[str, PaymentOutcome]] = {
    "payment.succeeded": PaymentOutcome.SUCCEEDED,
    "payment.failed": PaymentOutcome.FAILED,
    "payment.refunded": PaymentOutcome.REFUNDED,
}
PAID_TIERS: Final = frozenset({PlanTier.PRO, PlanTier.ULTRA})
LEGACY_TIER_ALIASES: Final[Mapping[str, PlanTier]] = {"ENTERPRISE": PlanTier.ULTRA}


def parse_payment_result(body: bytes) -> ApplyPaymentResultCommand:
    """ms-payment publishes a flat JSON object (see Catalogo-Eventos-AMQP-RabbitMQ, event 4)."""
    message = _load_object(body)
    event_type = _require_text(message, "eventType")
    outcome = _outcome(event_type)
    payment_id = _validate_payment_fields(message, outcome)
    return ApplyPaymentResultCommand(
        event_id=EventId(_require_uuid(message, "eventId")),
        event_type=event_type,
        account_id=AccountId(_require_uuid(message, "accountId")),
        outcome=outcome,
        plan=_paid_tier(_require_text(message, "planCode")),
        occurred_at=_optional_occurred_at(message),
        payment_id=PaymentId(payment_id),
    )


def _validate_payment_fields(
    message: Mapping[str, object], outcome: PaymentOutcome
) -> UUID:
    payment_id = _require_uuid(message, "paymentId")
    _require_text(message, "billingPeriod")
    amount_minor = _require_positive_int(message, "amountMinor")
    _require_text(message, "currency")
    status = _require_text(message, "status")
    if outcome is PaymentOutcome.REFUNDED:
        _validate_refund_fields(message, amount_minor, status)
    return payment_id


def _validate_refund_fields(
    message: Mapping[str, object], amount_minor: int, status: str
) -> None:
    refunded_minor = _require_positive_int(message, "refundedAmountMinor")
    if refunded_minor > amount_minor:
        raise MalformedMessage("refundedAmountMinor cannot exceed amountMinor")
    if status != "REFUNDED":
        raise MalformedMessage("status must be REFUNDED for payment.refunded")


def _load_object(body: bytes) -> Mapping[str, object]:
    try:
        decoded: object = json.loads(body)
    except ValueError as exc:  # JSONDecodeError and UnicodeDecodeError
        raise MalformedMessage("body is not valid JSON") from exc
    if not isinstance(decoded, dict):
        raise MalformedMessage("message must be a JSON object")
    return decoded


def _require_text(source: Mapping[str, object], field: str) -> str:
    raw = source.get(field)
    if not isinstance(raw, str) or not raw.strip():
        raise MalformedMessage(f"{field} is missing or not a string")
    return raw


def _require_uuid(source: Mapping[str, object], field: str) -> UUID:
    try:
        return UUID(_require_text(source, field))
    except ValueError as exc:
        raise MalformedMessage(f"{field} is not a UUID") from exc


def _optional_occurred_at(source: Mapping[str, object]) -> datetime:
    raw = source.get("occurredAt")
    if raw is None:
        return NO_PAYMENT_OCCURRED_AT
    if not isinstance(raw, str) or not raw.strip():
        raise MalformedMessage("occurredAt must be an ISO-8601 string")
    try:
        parsed = datetime.fromisoformat(raw)
    except ValueError as exc:
        raise MalformedMessage("occurredAt is not a valid ISO-8601 timestamp") from exc
    if parsed.tzinfo is None:
        raise MalformedMessage("occurredAt must include timezone offset")
    return parsed.astimezone(UTC)


def _require_positive_int(source: Mapping[str, object], field: str) -> int:
    raw = source.get(field)
    if isinstance(raw, bool) or not isinstance(raw, int) or raw <= 0:
        raise MalformedMessage(f"{field} must be a positive integer")
    return raw


def _outcome(event_type: str) -> PaymentOutcome:
    try:
        return OUTCOMES[event_type]
    except KeyError as exc:
        raise MalformedMessage(f"unsupported eventType '{event_type}'") from exc


def _paid_tier(raw: str) -> PlanTier:
    normalized = raw.strip().upper()
    if normalized in LEGACY_TIER_ALIASES:
        return LEGACY_TIER_ALIASES[normalized]
    try:
        tier = PlanTier(normalized)
    except ValueError as exc:
        raise MalformedMessage(f"planCode '{raw}' is not a plan") from exc
    if tier not in PAID_TIERS:
        raise MalformedMessage(f"planCode '{raw}' is not a paid plan")
    return tier
