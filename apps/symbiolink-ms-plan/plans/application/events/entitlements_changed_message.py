from dataclasses import dataclass
from datetime import datetime
from typing import Final
from uuid import uuid4

from plans.application.entitlements_mapper import to_entitlements_view
from plans.application.time_format import to_utc_iso
from plans.domain.models.entitlements import Entitlements
from plans.domain.models.identifiers import AccountId, OutboxMessageId
from plans.domain.models.outbox_message import OutboxMessage
from plans.domain.models.plan_definition import PlanDefinition

ENTITLEMENTS_CHANGED_EVENT: Final[str] = "plan.entitlements.changed"
SUBSCRIPTION_AGGREGATE: Final[str] = "Subscription"


@dataclass(frozen=True)
class EntitlementsChange:
    account_id: AccountId
    plan: PlanDefinition
    rights: Entitlements
    version: int
    occurred_at: datetime


def build_entitlements_changed_message(change: EntitlementsChange) -> OutboxMessage:
    """EntitlementsChangedIntegrationEvent as described in Catalogo-Eventos-AMQP-RabbitMQ."""
    message_id = OutboxMessageId(uuid4())
    return OutboxMessage(
        id=message_id,
        aggregate_type=SUBSCRIPTION_AGGREGATE,
        aggregate_id=str(change.account_id),
        event_type=ENTITLEMENTS_CHANGED_EVENT,
        payload=_envelope(message_id, change),
    )


def _envelope(message_id: OutboxMessageId, change: EntitlementsChange) -> dict[str, object]:
    return {
        "eventId": str(message_id),
        "eventType": ENTITLEMENTS_CHANGED_EVENT,
        "aggregateId": str(change.account_id),
        "occurredAt": to_utc_iso(change.occurred_at),
        "payload": _entitlements_payload(change),
    }


def _entitlements_payload(change: EntitlementsChange) -> dict[str, object]:
    rights = to_entitlements_view(change.rights)
    return {
        "accountId": str(change.account_id),
        "tier": change.plan.tier.value,
        "maxProfiles": rights.max_profiles,
        "maxActiveLinks": rights.max_active_links,
        "maxCustomTemplates": rights.max_custom_templates,
        "premiumTemplates": rights.premium_templates,
        "removeBranding": rights.remove_branding,
        "scheduledLinks": rights.scheduled_links,
        "advancedAnalytics": rights.advanced_analytics,
        "version": change.version,
    }
