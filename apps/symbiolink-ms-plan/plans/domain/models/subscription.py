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
        event_time = _resolve_timestamp(occurred_at, self.last_event_occurred_at, NO_PAYMENT_OCCURRED_AT)
        if plan.tier is PlanTier.BASICO:
            return self._downgrade_to_basic(plan, event_time)
        return replace(self, plan=plan, last_event_occurred_at=event_time)

    def assign_by_admin(self, plan: PlanDefinition, occurred_at: datetime) -> Subscription:
        """Directly assigns any tier by ROLE_ADMIN, restoring ACTIVE status without payment."""
        if plan.tier is PlanTier.BASICO:
            return self._downgrade_to_basic(plan, occurred_at)
        return replace(
            self,
            plan=plan,
            status=SubscriptionStatus.ACTIVE,
            period=BillingPeriod.monthly_from(occurred_at),
            cancel_at_period_end=False,
            past_due_since=NOT_PAST_DUE,
            last_event_occurred_at=occurred_at,
        )

    def _downgrade_to_basic(self, plan: PlanDefinition, event_time: datetime) -> Subscription:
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
            since = _resolve_timestamp(occurred_at, self.period.start, NOT_PAST_DUE)
            return replace(
                self,
                status=SubscriptionStatus.PAST_DUE,
                past_due_since=since,
                last_event_occurred_at=_resolve_timestamp(
                    occurred_at, self.last_event_occurred_at, NOT_PAST_DUE
                ),
            )
        if self.status is SubscriptionStatus.PAST_DUE and occurred_at != NOT_PAST_DUE:
            return self._advance_past_due_event_time(occurred_at)
        return self

    def _advance_past_due_event_time(self, occurred_at: datetime) -> Subscription:
        should_advance = (
            not self.has_last_event_occurred_at or occurred_at > self.last_event_occurred_at
        )
        next_time = occurred_at if should_advance else self.last_event_occurred_at
        return replace(self, last_event_occurred_at=next_time)

    def settle_payment(
        self,
        paid_at: datetime = NOT_PAST_DUE,
        payment_id: PaymentId = NO_PAYMENT_ID,
        occurred_at: datetime = NO_PAYMENT_OCCURRED_AT,
    ) -> Subscription:
        """A charge succeeded: sets a 30-day billing period, restores ACTIVE and clears past_due_since."""
        next_payment_id = payment_id if payment_id != NO_PAYMENT_ID else self.last_payment_id
        next_occurred_at = _resolve_timestamp(
            occurred_at, self.last_payment_occurred_at, NO_PAYMENT_OCCURRED_AT
        )
        next_event_at = _resolve_timestamp(
            occurred_at, self.last_event_occurred_at, NO_PAYMENT_OCCURRED_AT
        )
        return replace(
            self,
            status=SubscriptionStatus.ACTIVE,
            period=self._settled_period(paid_at),
            cancel_at_period_end=False,
            past_due_since=NOT_PAST_DUE,
            last_payment_id=next_payment_id,
            last_payment_occurred_at=next_occurred_at,
            last_event_occurred_at=next_event_at,
        )

    def _settled_period(self, paid_at: datetime) -> BillingPeriod:
        if self.plan.tier is PlanTier.BASICO and paid_at == NOT_PAST_DUE:
            return self.period
        period_start = _resolve_timestamp(paid_at, self.period.start, NOT_PAST_DUE)
        return BillingPeriod.monthly_from(period_start)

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


def _resolve_timestamp(candidate: datetime, fallback: datetime, sentinel: datetime) -> datetime:
    return candidate if candidate != sentinel else fallback
