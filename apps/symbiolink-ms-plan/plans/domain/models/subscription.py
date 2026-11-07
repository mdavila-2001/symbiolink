from __future__ import annotations

from dataclasses import dataclass, replace
from datetime import datetime
from uuid import uuid4

from plans.domain.models.billing_period import BillingPeriod
from plans.domain.models.identifiers import AccountId, SubscriptionId
from plans.domain.models.plan_definition import PlanDefinition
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


@dataclass(frozen=True)
class MissingSubscription:
    """Null Object: the account has no subscription yet (event not consumed)."""

    account_id: AccountId


SubscriptionLookup = Subscription | MissingSubscription
