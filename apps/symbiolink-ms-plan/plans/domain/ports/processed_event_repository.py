from abc import ABC, abstractmethod

from plans.domain.models.inbox_event import InboxEvent, InboxRegistration


class ProcessedEventRepository(ABC):
    @abstractmethod
    def register_if_new(self, event: InboxEvent) -> InboxRegistration: ...
