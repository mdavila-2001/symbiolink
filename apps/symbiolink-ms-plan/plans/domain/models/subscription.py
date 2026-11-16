from __future__ import annotations

from dataclasses import dataclass, replace
from datetime import datetime
from uuid import uuid4

from plans.domain.models.billing_period import BillingPeriod
from plans.domain.models.identifiers import AccountId, SubscriptionId
from plans.domain.models.plan_definition import PlanDefinition
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.subscription_status import SubscriptionStatus


@dataclass(frozen=True)
class Subscription:
    id: SubscriptionId
    account_id: AccountId
    plan: PlanDefinition
    status: SubscriptionStatus
    period: BillingPeriod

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

    def change_plan(self, plan: PlanDefinition) -> Subscription:
        """Same subscription, same billing period, different plan."""
        return replace(self, plan=plan)


    def fail_payment(self) -> Subscription:
        """A charge failed: an ACTIVE paid subscription falls to PAST_DUE (entitlements are kept).

        A free BASICO account owes nothing, and CANCELED/EXPIRED/PAST_DUE are not worsened.
        """
        if self.status is SubscriptionStatus.ACTIVE and self.plan.tier is not PlanTier.BASICO:
            return replace(self, status=SubscriptionStatus.PAST_DUE)
        return self

    def settle_payment(self) -> Subscription:
        """A charge succeeded: a PAST_DUE subscription is ACTIVE again."""
        if self.status is SubscriptionStatus.PAST_DUE:
            return replace(self, status=SubscriptionStatus.ACTIVE)
        return self


@dataclass(frozen=True)
class MissingSubscription:
    """Null Object: the account has no subscription yet (event not consumed)."""

    account_id: AccountId


SubscriptionLookup = Subscription | MissingSubscription
