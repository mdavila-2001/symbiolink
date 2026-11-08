from dataclasses import dataclass
from enum import Enum, auto

from plans.domain.models.identifiers import EventId


@dataclass(frozen=True)
class InboxEvent:
    event_id: EventId
    event_type: str


class InboxRegistration(Enum):
    REGISTERED = auto()
    DUPLICATE = auto()
