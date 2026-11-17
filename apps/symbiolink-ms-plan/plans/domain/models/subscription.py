from __future__ import annotations

from dataclasses import dataclass, replace
from datetime import UTC, datetime, timedelta
from typing import Final
from uuid import uuid4

from plans.domain.exceptions import InvalidPlanTransitionException
from plans.domain.models.billing_period import BillingPeriod
from plans.domain.models.identifiers import NO_PAYMENT_ID, AccountId, PaymentId, SubscriptionId
from plans.domain.models.plan_definition import PlanDefinition
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.subscription_status import SubscriptionStatus

# Special Case for "not past due" (NULL past_due_since in the DDL); the persistence
# mapper converts it to NULL on write and from NULL on read.
NOT_PAST_DUE: Final[datetime] = datetime.max.replace(tzinfo=UTC)
NO_PAYMENT_OCCURRED_AT: Final[datetime] = datetime.min.replace(tzinfo=UTC)
DEFAULT_GRACE_PERIOD_DAYS: Final[int] = 7


@dataclass(frozen=True)
class Subscription:
    id: SubscriptionId
    account_id: AccountId
    plan: PlanDefinition
    status: SubscriptionStatus
    period: BillingPeriod
    cancel_at_period_end: bool = False
    past_due_since: datetime = NOT_PAST_DUE
    last_payment_id: PaymentId = NO_PAYMENT_ID
    last_payment_occurred_at: datetime = NO_PAYMENT_OCCURRED_AT
    last_event_occurred_at: datetime = NO_PAYMENT_OCCURRED_AT

    @classmethod
    def provision(
        cls, account_id: AccountId, plan: PlanDefinition, started_at: datetime
    ) -> Subscription:
        return cls(
            id=SubscriptionId(uuid4()),
            account_id=account_id,
            plan=plan,
            status=SubscriptionStatus.ACTIVE,
            period=BillingPeriod.open_ended_from(started_at),
        )

    @property
    def has_past_due_since(self) -> bool:
        return self.past_due_since != NOT_PAST_DUE

    @property
    def has_last_payment_id(self) -> bool:
        return self.last_payment_id != NO_PAYMENT_ID

    @property
    def has_last_payment_occurred_at(self) -> bool:
        return self.last_payment_occurred_at != NO_PAYMENT_OCCURRED_AT

    @property
    def has_last_event_occurred_at(self) -> bool:
        return self.last_event_occurred_at != NO_PAYMENT_OCCURRED_AT

    def change_plan(
        self, plan: PlanDefinition, occurred_at: datetime = NO_PAYMENT_OCCURRED_AT
    ) -> Subscription:
        """Moves the subscription to another plan; moving to BASICO clears paid lifecycle state
        while preserving last_payment_occurred_at and advancing last_event_occurred_at."""
        event_time = (
            occurred_at
            if occurred_at != NO_PAYMENT_OCCURRED_AT
            else self.last_event_occurred_at
        )
        if plan.tier is PlanTier.BASICO:
            return replace(
                self,
                plan=plan,
                status=SubscriptionStatus.ACTIVE,
                period=BillingPeriod.open_ended_from(self.period.start),
                cancel_at_period_end=False,
                past_due_since=NOT_PAST_DUE,
                last_payment_id=NO_PAYMENT_ID,
                last_event_occurred_at=event_time,
            )
        return replace(self, plan=plan, last_event_occurred_at=event_time)

    def mark_cancel_at_period_end(self) -> Subscription:
        """Marks an active paid subscription to end when its current billing period closes."""
        if self.plan.tier is PlanTier.BASICO:
            raise InvalidPlanTransitionException(self.plan.tier, PlanTier.BASICO)
        return replace(self, cancel_at_period_end=True)

    def fail_payment(self, occurred_at: datetime = NOT_PAST_DUE) -> Subscription:
        """A charge failed: an ACTIVE paid subscription falls to PAST_DUE and records past_due_since.

        If already PAST_DUE, the original past_due_since date is preserved (never reset),
        while advancing last_event_occurred_at.
        A free BASICO account owes nothing, and CANCELED/EXPIRED are not worsened.
        """
        if self.status is SubscriptionStatus.ACTIVE and self.plan.tier is not PlanTier.BASICO:
            since = self.period.start if occurred_at == NOT_PAST_DUE else occurred_at
            return replace(
                self,
                status=SubscriptionStatus.PAST_DUE,
                past_due_since=since,
                last_event_occurred_at=(
                    occurred_at if occurred_at != NOT_PAST_DUE else self.last_event_occurred_at
                ),
            )
        if self.status is SubscriptionStatus.PAST_DUE and occurred_at != NOT_PAST_DUE:
            return replace(
                self,
                last_event_occurred_at=(
                    occurred_at
                    if not self.has_last_event_occurred_at or occurred_at > self.last_event_occurred_at
                    else self.last_event_occurred_at
                ),
            )
        return self

    def settle_payment(
        self,
        paid_at: datetime = NOT_PAST_DUE,
        payment_id: PaymentId = NO_PAYMENT_ID,
        occurred_at: datetime = NO_PAYMENT_OCCURRED_AT,
    ) -> Subscription:
        """A charge succeeded: sets a 30-day billing period, restores ACTIVE and clears past_due_since."""
        period_start = self.period.start if paid_at == NOT_PAST_DUE else paid_at
        new_period = (
            self.period
            if self.plan.tier is PlanTier.BASICO and paid_at == NOT_PAST_DUE
            else BillingPeriod.monthly_from(period_start)
        )
        return replace(
            self,
            status=SubscriptionStatus.ACTIVE,
            period=new_period,
            cancel_at_period_end=False,
            past_due_since=NOT_PAST_DUE,
            last_payment_id=payment_id if payment_id != NO_PAYMENT_ID else self.last_payment_id,
            last_payment_occurred_at=(
                occurred_at
                if occurred_at != NO_PAYMENT_OCCURRED_AT
                else self.last_payment_occurred_at
            ),
            last_event_occurred_at=(
                occurred_at
                if occurred_at != NO_PAYMENT_OCCURRED_AT
                else self.last_event_occurred_at
            ),
        )

    def is_expired_at(
        self, now: datetime, grace_period_days: int = DEFAULT_GRACE_PERIOD_DAYS
    ) -> bool:
        """True when PAST_DUE exceeded the grace period or a canceled cycle reached period end."""
        past_due_expired = (
            self.status is SubscriptionStatus.PAST_DUE
            and self.has_past_due_since
            and now >= self.past_due_since + timedelta(days=grace_period_days)
        )
        canceled_period_expired = (
            self.cancel_at_period_end
            and not self.period.is_open_ended
            and now >= self.period.end
        )
        return past_due_expired or canceled_period_expired


@dataclass(frozen=True)
class MissingSubscription:
    """Null Object: the account has no subscription yet (event not consumed)."""

    account_id: AccountId


SubscriptionLookup = Subscription | MissingSubscription
