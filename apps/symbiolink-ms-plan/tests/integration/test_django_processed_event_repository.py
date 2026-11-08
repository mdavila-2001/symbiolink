from uuid import uuid4

import pytest

from plans.domain.models.identifiers import EventId
from plans.domain.models.inbox_event import InboxEvent, InboxRegistration
from plans.infrastructure.adapters.django_processed_event_repository import (
    DjangoProcessedEventRepository,
)
from plans.infrastructure.persistence.models import InboxEventModel

pytestmark = [pytest.mark.integration, pytest.mark.django_db]

EVENT_TYPE = "identity.user.registered"


def test_given_new_event_when_registered_twice_then_registered_then_duplicate_with_one_row() -> None:
    repository = DjangoProcessedEventRepository()
    event = InboxEvent(event_id=EventId(uuid4()), event_type=EVENT_TYPE)

    first = repository.register_if_new(event)
    second = repository.register_if_new(event)

    assert (first, second) == (InboxRegistration.REGISTERED, InboxRegistration.DUPLICATE)
    assert InboxEventModel.objects.filter(event_id=event.event_id).count() == 1
