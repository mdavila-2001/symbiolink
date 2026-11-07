from typing import NewType
from uuid import UUID

AccountId = NewType("AccountId", UUID)
SubscriptionId = NewType("SubscriptionId", UUID)
PlanDefinitionId = NewType("PlanDefinitionId", UUID)
EventId = NewType("EventId", UUID)
OutboxMessageId = NewType("OutboxMessageId", UUID)
