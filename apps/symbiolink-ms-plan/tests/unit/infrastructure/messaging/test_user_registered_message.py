import json
from datetime import UTC, datetime
from uuid import UUID

import pytest

from plans.infrastructure.messaging.user_registered_message import (
    MalformedUserRegisteredMessage,
    parse_user_registered,
)

EVENT_ID = "a7b3c4d5-e6f7-48a9-bc01-123456789abc"
ACCOUNT_ID = "550e8400-e29b-41d4-a716-446655440000"


def envelope(**overrides: object) -> bytes:
    body: dict[str, object] = {
        "eventId": EVENT_ID,
        "eventType": "identity.user.registered",
        "aggregateId": ACCOUNT_ID,
        "occurredAt": "2026-10-16T04:15:00Z",
        "payload": {"accountId": ACCOUNT_ID, "email": "developer@symbiolink.io", "role": "ROLE_USER"},
    }
    body.update(overrides)
    return json.dumps(body).encode()


def test_given_catalog_envelope_when_parse_then_command_has_ids_type_and_time() -> None:
    command = parse_user_registered(envelope())

    assert command.event_id == UUID(EVENT_ID)
    assert command.account_id == UUID(ACCOUNT_ID)
    assert command.event_type == "identity.user.registered"
    assert command.occurred_at == datetime(2026, 10, 16, 4, 15, tzinfo=UTC)


@pytest.mark.parametrize(
    "body",
    [
        b"not json at all",
        b"\xff\xfe",
        b"[1, 2, 3]",
        envelope(eventId=None),
        envelope(eventId="not-a-uuid"),
        envelope(payload={}),
        envelope(payload="text"),
        envelope(payload={"accountId": "not-a-uuid"}),
        envelope(payload={"accountId": 42}),
    ],
)
def test_given_unusable_message_when_parse_then_malformed(body: bytes) -> None:
    with pytest.raises(MalformedUserRegisteredMessage):
        parse_user_registered(body)


def test_given_missing_event_type_when_parse_then_default_identity_event() -> None:
    body = json.loads(envelope())
    del body["eventType"]

    command = parse_user_registered(json.dumps(body).encode())

    assert command.event_type == "identity.user.registered"


def test_given_missing_or_invalid_occurred_at_when_parse_then_now_in_utc() -> None:
    for occurred_at in (None, "yesterday-ish"):
        before = datetime.now(UTC)

        command = parse_user_registered(envelope(occurredAt=occurred_at))

        assert before <= command.occurred_at <= datetime.now(UTC)
