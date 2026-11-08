from datetime import datetime

from plans.domain.models.billing_period import NO_PERIOD_END, BillingPeriod
from plans.domain.models.identifiers import (
    AccountId,
    OutboxMessageId,
    PlanDefinitionId,
    SubscriptionId,
)
from plans.domain.models.outbox_message import OutboxMessage
from plans.domain.models.plan_definition import PlanDefinition
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.subscription import Subscription
from plans.domain.models.subscription_status import SubscriptionStatus
from plans.infrastructure.persistence.models import (
    OutboxMessageModel,
    PlanDefinitionModel,
    SubscriptionModel,
)


def to_plan_definition(row: PlanDefinitionModel) -> PlanDefinition:
    return PlanDefinition(
        id=PlanDefinitionId(row.id),
        tier=PlanTier(row.code),
        name=row.name,
        price=row.price,
        currency=row.currency,
    )


def to_billing_period(start: datetime, end: datetime | None) -> BillingPeriod:
    """A NULL current_period_end is the open-ended Special Case, never None."""
    return BillingPeriod(start=start, end=NO_PERIOD_END if end is None else end)


def to_db_period_end(period: BillingPeriod) -> datetime | None:
    """Only for SQL parameters: the open-ended Special Case is stored as NULL."""
    return None if period.is_open_ended else period.end


def to_subscription(row: SubscriptionModel) -> Subscription:
    return Subscription(
        id=SubscriptionId(row.id),
        account_id=AccountId(row.account_id),
        plan=to_plan_definition(row.plan_definition),
        status=SubscriptionStatus(row.status),
        period=to_billing_period(row.current_period_start, row.current_period_end),
    )


def to_outbox_message(row: OutboxMessageModel) -> OutboxMessage:
    return OutboxMessage(
        id=OutboxMessageId(row.id),
        aggregate_type=row.aggregate_type,
        aggregate_id=row.aggregate_id,
        event_type=row.event_type,
        payload=row.payload,
        attempts=row.attempts,
    )
