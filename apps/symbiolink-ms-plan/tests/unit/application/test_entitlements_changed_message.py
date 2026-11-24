from datetime import UTC, datetime
from uuid import UUID, uuid4

from plans.application.events.entitlements_changed_message import (
    ENTITLEMENTS_CHANGED_EVENT,
    EntitlementsChange,
    build_entitlements_changed_message,
)
from plans.domain.models.identifiers import AccountId
from plans.domain.strategies.pro_plan_strategy import ProPlanStrategy
from tests.fakes.repositories import PRO_PLAN

OCCURRED_AT = datetime(2026, 11, 7, 15, 30, tzinfo=UTC)


def change(account: AccountId, version: int = 1) -> EntitlementsChange:
    return EntitlementsChange(
        account_id=account,
        plan=PRO_PLAN,
        rights=ProPlanStrategy().entitlements(),
        version=version,
        occurred_at=OCCURRED_AT,
    )


def test_given_a_pro_change_when_built_then_envelope_matches_the_amqp_catalog() -> None:
    account = AccountId(uuid4())

    message = build_entitlements_changed_message(change(account, version=2))

    assert message.aggregate_type == "Subscription"
    assert message.aggregate_id == str(account)
    assert message.event_type == ENTITLEMENTS_CHANGED_EVENT == "plan.entitlements.changed"
    assert message.payload == {
        "eventId": str(message.id),
        "eventType": "plan.entitlements.changed",
        "aggregateId": str(account),
        "occurredAt": "2026-11-07T15:30:00Z",
        "payload": {
            "accountId": str(account),
            "tier": "PRO",
            "maxProfiles": 10,
            "maxActiveLinks": -1,
            "maxCustomTemplates": 1,
            "premiumTemplates": True,
            "removeBranding": True,
            "scheduledLinks": True,
            "advancedAnalytics": True,
            "version": 2,
        },
    }


def test_given_two_builds_when_compared_then_event_ids_are_distinct_uuids() -> None:
    account = AccountId(uuid4())

    first = build_entitlements_changed_message(change(account))
    second = build_entitlements_changed_message(change(account))

    assert first.id != second.id
    assert UUID(str(first.id)).version == 4
