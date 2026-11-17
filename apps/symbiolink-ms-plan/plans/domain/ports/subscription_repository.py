from abc import ABC, abstractmethod
from datetime import datetime

from plans.domain.models.identifiers import AccountId
from plans.domain.models.subscription import (
    DEFAULT_GRACE_PERIOD_DAYS,
    NOT_PAST_DUE,
    Subscription,
    SubscriptionLookup,
)


class SubscriptionRepository(ABC):
    @abstractmethod
    def find_by_account(self, account_id: AccountId) -> SubscriptionLookup: ...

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
        """Account ids of paid subscriptions that have reached their expiry threshold at `now`."""
