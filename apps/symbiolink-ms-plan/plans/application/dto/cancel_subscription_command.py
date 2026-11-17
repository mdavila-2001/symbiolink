from dataclasses import dataclass

from plans.domain.models.identifiers import AccountId


@dataclass(frozen=True)
class CancelSubscriptionCommand:
    account_id: AccountId
