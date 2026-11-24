from datetime import datetime
from uuid import UUID

from plans.domain.models.billing_period import NO_PERIOD_END, BillingPeriod
from plans.domain.models.identifiers import (
    NO_PAYMENT_ID,
    AccountId,
    OutboxMessageId,
    PaymentId,
    PlanDefinitionId,
    SubscriptionId,
)
from plans.domain.models.outbox_message import OutboxMessage
from plans.domain.models.plan_definition import PlanDefinition
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.subscription import (
    NO_PAYMENT_OCCURRED_AT,
    NOT_PAST_DUE,
    Subscription,
)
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


def to_past_due_since(value: datetime | None) -> datetime:
    """A NULL past_due_since is the NOT_PAST_DUE Special Case, never None."""
    return NOT_PAST_DUE if value is None else value


def to_db_past_due_since(subscription: Subscription) -> datetime | None:
    """Only for SQL parameters: NOT_PAST_DUE is stored as NULL."""
    return subscription.past_due_since if subscription.has_past_due_since else None


def to_last_payment_id(value: UUID | None) -> PaymentId:
    """A NULL last_payment_id is the NO_PAYMENT_ID Special Case, never None."""
    return NO_PAYMENT_ID if value is None else PaymentId(value)


def to_db_last_payment_id(subscription: Subscription) -> UUID | None:
    """Only for SQL parameters: NO_PAYMENT_ID is stored as NULL."""
    return subscription.last_payment_id if subscription.has_last_payment_id else None


def to_last_payment_occurred_at(value: datetime | None) -> datetime:
    """A NULL last_payment_occurred_at is the NO_PAYMENT_OCCURRED_AT Special Case, never None."""
    return NO_PAYMENT_OCCURRED_AT if value is None else value


def to_db_last_payment_occurred_at(subscription: Subscription) -> datetime | None:
    """Only for SQL parameters: NO_PAYMENT_OCCURRED_AT is stored as NULL."""
    return (
        subscription.last_payment_occurred_at
        if subscription.has_last_payment_occurred_at
        else None
    )


def to_last_event_occurred_at(value: datetime | None) -> datetime:
    """A NULL last_event_occurred_at is the NO_PAYMENT_OCCURRED_AT Special Case, never None."""
    return NO_PAYMENT_OCCURRED_AT if value is None else value


def to_db_last_event_occurred_at(subscription: Subscription) -> datetime | None:
    """Only for SQL parameters: NO_PAYMENT_OCCURRED_AT is stored as NULL."""
    return (
        subscription.last_event_occurred_at
        if subscription.has_last_event_occurred_at
        else None
    )


def to_subscription(row: SubscriptionModel) -> Subscription:
    return Subscription(
        id=SubscriptionId(row.id),
        account_id=AccountId(row.account_id),
        plan=to_plan_definition(row.plan_definition),
        status=SubscriptionStatus(row.status),
        period=to_billing_period(row.current_period_start, row.current_period_end),
        cancel_at_period_end=bool(row.cancel_at_period_end),
        past_due_since=to_past_due_since(row.past_due_since),
        last_payment_id=to_last_payment_id(row.last_payment_id),
        last_payment_occurred_at=to_last_payment_occurred_at(row.last_payment_occurred_at),
        last_event_occurred_at=to_last_event_occurred_at(row.last_event_occurred_at),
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
