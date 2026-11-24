import json
from collections.abc import Mapping
from datetime import UTC, datetime
from uuid import UUID

from plans.application.dto.provision_basic_subscription_command import (
    ProvisionBasicSubscriptionCommand,
)
from plans.domain.models.identifiers import AccountId, EventId
from plans.infrastructure.messaging.inbox_message_handler import MalformedMessage

DEFAULT_EVENT_TYPE = "identity.user.registered"
EVENT_ID_FIELD = "eventId"
EVENT_TYPE_FIELD = "eventType"
OCCURRED_AT_FIELD = "occurredAt"
PAYLOAD_FIELD = "payload"
ACCOUNT_ID_FIELD = "accountId"


class MalformedUserRegisteredMessage(MalformedMessage):
    """The body cannot be turned into a command; retrying will never help."""


def parse_user_registered(body: bytes) -> ProvisionBasicSubscriptionCommand:
    envelope = _load_object(body)
    payload = _as_object(envelope.get(PAYLOAD_FIELD), PAYLOAD_FIELD)
    return ProvisionBasicSubscriptionCommand(
        event_id=EventId(_require_uuid(envelope, EVENT_ID_FIELD)),
        event_type=_event_type(envelope),
        account_id=AccountId(_require_uuid(payload, ACCOUNT_ID_FIELD)),
        occurred_at=_occurred_at(envelope),
    )


def _load_object(body: bytes) -> Mapping[str, object]:
    try:
        decoded: object = json.loads(body)
    except ValueError as exc:  # JSONDecodeError and UnicodeDecodeError
        raise MalformedUserRegisteredMessage("body is not valid JSON") from exc
    return _as_object(decoded, "message")


def _as_object(value: object, name: str) -> Mapping[str, object]:
    if not isinstance(value, dict):
        raise MalformedUserRegisteredMessage(f"{name} must be a JSON object")
    return value


def _require_uuid(source: Mapping[str, object], field: str) -> UUID:
    raw = source.get(field)
    if not isinstance(raw, str):
        raise MalformedUserRegisteredMessage(f"{field} is missing or not a string")
    try:
        return UUID(raw)
    except ValueError as exc:
        raise MalformedUserRegisteredMessage(f"{field} is not a UUID") from exc


def _event_type(envelope: Mapping[str, object]) -> str:
    raw = envelope.get(EVENT_TYPE_FIELD)
    return raw if isinstance(raw, str) and raw.strip() else DEFAULT_EVENT_TYPE


def _occurred_at(envelope: Mapping[str, object]) -> datetime:
    raw = envelope.get(OCCURRED_AT_FIELD)
    try:
        return datetime.fromisoformat(raw) if isinstance(raw, str) else datetime.now(UTC)
    except ValueError:
        return datetime.now(UTC)
