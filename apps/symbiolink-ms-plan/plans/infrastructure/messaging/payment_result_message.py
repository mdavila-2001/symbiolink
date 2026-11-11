import json
from collections.abc import Mapping
from datetime import UTC, datetime
from typing import Final
from uuid import UUID

from plans.application.dto.apply_payment_result_command import (
    ApplyPaymentResultCommand,
    PaymentOutcome,
)
from plans.domain.models.identifiers import AccountId, EventId
from plans.domain.models.plan_tier import PlanTier
from plans.infrastructure.messaging.inbox_message_handler import MalformedMessage

OUTCOMES: Final[Mapping[str, PaymentOutcome]] = {
    "payment.succeeded": PaymentOutcome.SUCCEEDED,
    "payment.failed": PaymentOutcome.FAILED,
}
PAID_TIERS: Final = frozenset({PlanTier.PRO, PlanTier.ENTERPRISE})


def parse_payment_result(body: bytes) -> ApplyPaymentResultCommand:
    """ms-payment publishes a flat JSON object (see Catalogo-Eventos-AMQP-RabbitMQ, event 4)."""
    message = _load_object(body)
    event_type = _require_text(message, "eventType")
    return ApplyPaymentResultCommand(
        event_id=EventId(_require_uuid(message, "eventId")),
        event_type=event_type,
        account_id=AccountId(_require_uuid(message, "accountId")),
        outcome=_outcome(event_type),
        plan=_paid_tier(_require_text(message, "planCode")),
        occurred_at=datetime.now(UTC),
    )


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


def _outcome(event_type: str) -> PaymentOutcome:
    try:
        return OUTCOMES[event_type]
    except KeyError as exc:
        raise MalformedMessage(f"unsupported eventType '{event_type}'") from exc


def _paid_tier(raw: str) -> PlanTier:
    try:
        tier = PlanTier(raw)
    except ValueError as exc:
        raise MalformedMessage(f"planCode '{raw}' is not a plan") from exc
    if tier not in PAID_TIERS:
        raise MalformedMessage(f"planCode '{raw}' is not a paid plan")
    return tier
