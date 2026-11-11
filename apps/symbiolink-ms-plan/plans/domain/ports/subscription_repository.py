from abc import ABC, abstractmethod

from plans.domain.models.identifiers import AccountId
from plans.domain.models.subscription import Subscription, SubscriptionLookup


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
