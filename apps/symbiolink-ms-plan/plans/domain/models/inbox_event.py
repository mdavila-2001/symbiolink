from dataclasses import dataclass
from enum import Enum, auto

from plans.domain.models.identifiers import NO_PAYMENT_ID, EventId, PaymentId


@dataclass(frozen=True)
class InboxEvent:
    event_id: EventId
    event_type: str
    payment_id: PaymentId = NO_PAYMENT_ID


class InboxRegistration(Enum):
    REGISTERED = auto()
    DUPLICATE = auto()
