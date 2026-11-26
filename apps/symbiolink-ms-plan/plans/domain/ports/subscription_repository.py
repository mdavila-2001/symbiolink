from abc import ABC, abstractmethod
from datetime import datetime
from typing import Final
from uuid import UUID

from plans.domain.models.identifiers import AccountId
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.subscription import (
    DEFAULT_GRACE_PERIOD_DAYS,
    NOT_PAST_DUE,
    Subscription,
    SubscriptionLookup,
)

BATCH_START_ACCOUNT_ID: Final[AccountId] = AccountId(UUID(int=0))
DEFAULT_ACCOUNT_BATCH_LIMIT: Final[int] = 100


class SubscriptionRepository(ABC):
    @abstractmethod
    def find_by_account(self, account_id: AccountId) -> SubscriptionLookup: ...

    @abstractmethod
    def find_by_accounts(self, account_ids: list[AccountId]) -> list[Subscription]:
        """Subscriptions that exist for the given accounts; accounts without one are simply absent."""

    @abstractmethod
    def find_by_account_for_update(self, account_id: AccountId) -> SubscriptionLookup:
        """Like find_by_account, but locks the row until the surrounding transaction ends."""

    @abstractmethod
    def add_if_absent(self, subscription: Subscription) -> None:
        """Insert unless the account already has a subscription (idempotent)."""

    @abstractmethod
    def replace_status(self, subscription: Subscription) -> None:
        """Persist the status of an existing subscription, matched by (id, account_id)."""

    @abstractmethod
    def replace_plan(self, subscription: Subscription) -> None:
        """Persist the plan of an existing subscription, matched by (id, account_id)."""

    @abstractmethod
    def list_expiry_candidates(
        self,
        now: datetime = NOT_PAST_DUE,
        grace_period_days: int = DEFAULT_GRACE_PERIOD_DAYS,
    ) -> list[AccountId]:
        """Account ids of paid subscriptions that must change at `now`: an unpaid month that ended, a PAST_DUE
        grace that ran out, or a canceled cycle that reached its end."""

    @abstractmethod
    def list_pending_limits_broadcast(
        self, tier: PlanTier, revision: int, limit: int = DEFAULT_ACCOUNT_BATCH_LIMIT
    ) -> list[AccountId]:
        """Ordered accounts of `tier` whose last broadcast limits revision is older than `revision`."""

    @abstractmethod
    def claim_limits_broadcast(self, account_id: AccountId, revision: int) -> bool:
        """Mark the account as broadcast at `revision`; False when it already was (lost the race)."""

    @abstractmethod
    def list_account_ids_by_tier(
        self,
        tier: PlanTier,
        after_account_id: AccountId = BATCH_START_ACCOUNT_ID,
        limit: int = DEFAULT_ACCOUNT_BATCH_LIMIT,
    ) -> list[AccountId]:
        """Paginated ordered account ids currently subscribed to `tier` after cursor."""
