import logging
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime

from plans.application.dto.change_plan_command import ChangePlanCommand
from plans.application.use_cases.change_plan_use_case import ChangePlanUseCase
from plans.domain.models.identifiers import AccountId
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.plan_transition import DOWNGRADE_TO_BASICO
from plans.domain.models.subscription import (
    DEFAULT_GRACE_PERIOD_DAYS,
    MissingSubscription,
    Subscription,
)
from plans.domain.ports.subscription_repository import SubscriptionRepository
from plans.domain.ports.unit_of_work import UnitOfWork

LOGGER = logging.getLogger(__name__)


def _utc_now() -> datetime:
    return datetime.now(UTC)


@dataclass(frozen=True)
class ExpireSubscriptionsPorts:
    subscriptions: SubscriptionRepository
    unit_of_work: UnitOfWork


class ExpireSubscriptionsUseCase:
    """Marks PAST_DUE every paid month that ended unpaid, and downgrades to BASICO every subscription
    whose PAST_DUE grace period or canceled cycle ended.

    Row-level locking via find_by_account_for_update ensures that two concurrent executions
    never downgrade the same subscription twice or emit duplicate Outbox events.
    """

    def __init__(
        self,
        ports: ExpireSubscriptionsPorts,
        change_plan: ChangePlanUseCase,
        grace_period_days: int = DEFAULT_GRACE_PERIOD_DAYS,
    ) -> None:
        self._ports = ports
        self._change_plan = change_plan
        self._grace_period_days = grace_period_days

    def execute(self, clock: Callable[[], datetime] = _utc_now) -> int:
        now = clock()
        expired_count = 0
        candidates = self._ports.subscriptions.list_expiry_candidates(
            now, self._grace_period_days
        )
        for account_id in candidates:
            if self._expire_if_due(account_id, now):
                expired_count += 1
        return expired_count

    def _expire_if_due(self, account_id: AccountId, now: datetime) -> bool:
        with self._ports.unit_of_work.transaction():
            match self._ports.subscriptions.find_by_account_for_update(account_id):
                case MissingSubscription():
                    return False
                case Subscription() as subscription:
                    if not self._should_expire(subscription, now):
                        self._fall_due_if_unpaid(subscription, now)
                        return False
                    self._change_plan.execute(
                        ChangePlanCommand(account_id, DOWNGRADE_TO_BASICO, now)
                    )
                    return True

    def _fall_due_if_unpaid(self, subscription: Subscription, now: datetime) -> None:
        """The paid month ended without a payment: PAST_DUE from its end, rights kept during the grace."""
        if not subscription.is_due_at(now):
            return
        self._ports.subscriptions.replace_status(subscription.fall_due(now))
        LOGGER.info("Account %s is PAST_DUE since %s", subscription.account_id, subscription.period.end)

    def _should_expire(self, subscription: Subscription, now: datetime) -> bool:
        return (
            subscription.plan.tier is not PlanTier.BASICO
            and subscription.is_expired_at(now, self._grace_period_days)
        )
