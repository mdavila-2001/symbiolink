from dataclasses import dataclass
from datetime import datetime
from enum import Enum, auto

from plans.domain.models.identifiers import AccountId, EventId
from plans.domain.models.plan_tier import PlanTier


class PaymentOutcome(Enum):
    SUCCEEDED = auto()
    FAILED = auto()


@dataclass(frozen=True)
class ApplyPaymentResultCommand:
    event_id: EventId
    event_type: str
    account_id: AccountId
    outcome: PaymentOutcome
    plan: PlanTier
    occurred_at: datetime
