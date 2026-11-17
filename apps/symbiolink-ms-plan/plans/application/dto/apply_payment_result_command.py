from dataclasses import dataclass
from datetime import datetime
from enum import Enum, auto

from plans.domain.models.identifiers import NO_PAYMENT_ID, AccountId, EventId, PaymentId
from plans.domain.models.plan_tier import PlanTier


class PaymentOutcome(Enum):
    SUCCEEDED = auto()
    FAILED = auto()
    REFUNDED = auto()


@dataclass(frozen=True)
class ApplyPaymentResultCommand:
    event_id: EventId
    event_type: str
    account_id: AccountId
    outcome: PaymentOutcome
    plan: PlanTier
    occurred_at: datetime
    payment_id: PaymentId = NO_PAYMENT_ID
