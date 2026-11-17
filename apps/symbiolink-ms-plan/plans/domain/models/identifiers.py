from typing import Final, NewType
from uuid import UUID

AccountId = NewType("AccountId", UUID)
SubscriptionId = NewType("SubscriptionId", UUID)
PlanDefinitionId = NewType("PlanDefinitionId", UUID)
EventId = NewType("EventId", UUID)
PaymentId = NewType("PaymentId", UUID)
OutboxMessageId = NewType("OutboxMessageId", UUID)

NO_PAYMENT_ID: Final[PaymentId] = PaymentId(UUID(int=0))
