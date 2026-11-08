from dataclasses import dataclass
from datetime import datetime

from plans.domain.models.identifiers import AccountId, EventId


@dataclass(frozen=True)
class ProvisionBasicSubscriptionCommand:
    event_id: EventId
    event_type: str
    account_id: AccountId
    occurred_at: datetime
