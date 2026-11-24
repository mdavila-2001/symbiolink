from abc import ABC, abstractmethod

from plans.domain.models.identifiers import PaymentId
from plans.domain.models.inbox_event import InboxEvent, InboxRegistration


class ProcessedEventRepository(ABC):
    @abstractmethod
    def register_if_new(self, event: InboxEvent) -> InboxRegistration: ...

    @abstractmethod
    def has_payment_event(self, payment_id: PaymentId, event_types: frozenset[str]) -> bool: ...
