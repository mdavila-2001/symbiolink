from abc import ABC, abstractmethod

from plans.domain.models.identifiers import AccountId
from plans.domain.models.subscription import Subscription, SubscriptionLookup


class SubscriptionRepository(ABC):
    @abstractmethod
    def find_by_account(self, account_id: AccountId) -> SubscriptionLookup: ...

    @abstractmethod
    def add_if_absent(self, subscription: Subscription) -> None:
        """Insert unless the account already has a subscription (idempotent)."""
