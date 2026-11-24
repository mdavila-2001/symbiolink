import json
from datetime import UTC, datetime, timedelta
from http import HTTPStatus
from uuid import UUID, uuid4

import pytest
from django.test import Client

from plans.application.dto.change_plan_command import ChangePlanCommand
from plans.application.use_cases.change_plan_use_case import ChangePlanPorts, ChangePlanUseCase
from plans.application.use_cases.expire_subscriptions_use_case import (
    ExpireSubscriptionsPorts,
    ExpireSubscriptionsUseCase,
)
from plans.application.use_cases.relay_outbox_use_case import RelayOutboxPorts, RelayOutboxUseCase
from plans.domain.models.identifiers import AccountId
from plans.domain.models.outbox_message import OutboxMessage
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.plan_transition import UPGRADE_TO_PRO
from plans.domain.models.subscription import Subscription
from plans.infrastructure.adapters.django_outbox_repository import DjangoOutboxRepository
from plans.infrastructure.adapters.django_plan_definition_repository import (
    DjangoPlanDefinitionRepository,
)
from plans.infrastructure.adapters.django_subscription_repository import (
    DjangoSubscriptionRepository,
)
from plans.infrastructure.adapters.django_unit_of_work import DjangoUnitOfWork
from plans.infrastructure.persistence.models import OutboxMessageModel, SubscriptionModel
from plans.interfaces.api.security import ACCOUNT_ID_HEADER
from tests.fakes.outbox import RecordingEventPublisher
from tests.fakes.repositories import STARTED_AT

pytestmark = [pytest.mark.integration, pytest.mark.django_db]

PRO_ID = UUID("22222222-2222-2222-2222-222222222222")
BASICO_ID = UUID("11111111-1111-1111-1111-111111111111")
NOW = datetime(2026, 11, 7, 15, 30, tzinfo=UTC)


def provision_basico() -> AccountId:
    account = AccountId(uuid4())
    plan = DjangoPlanDefinitionRepository().get_by_tier(PlanTier.BASICO)
    DjangoSubscriptionRepository().add_if_absent(Subscription.provision(account, plan, STARTED_AT))
    return account


def change_plan(account: AccountId, path: str) -> tuple[int, dict[str, object]]:
    response = Client().post(path, headers={ACCOUNT_ID_HEADER: str(account)})
    return response.status_code, json.loads(response.content)


def upgrade_to_pro_via_use_case(account: AccountId) -> None:
    use_case = ChangePlanUseCase(
        ChangePlanPorts(
            subscriptions=DjangoSubscriptionRepository(),
            plan_definitions=DjangoPlanDefinitionRepository(),
            outbox=DjangoOutboxRepository(),
            unit_of_work=DjangoUnitOfWork(),
        )
    )
    use_case.execute(ChangePlanCommand(account, UPGRADE_TO_PRO, NOW))


def plan_of(account: AccountId) -> UUID:
    return SubscriptionModel.objects.get(account_id=account).plan_definition_id


def versions_of(account: AccountId) -> list[object]:
    rows = OutboxMessageModel.objects.filter(aggregate_id=str(account)).order_by("created_at", "id")
    return [row.payload["payload"]["version"] for row in rows]


def test_given_basico_when_post_direct_upgrade_then_403_and_nothing_changes() -> None:
    account = provision_basico()

    status, body = change_plan(account, "/api/v1/plans/upgrade")

    assert (status, body["code"]) == (HTTPStatus.FORBIDDEN, "ERR_DIRECT_UPGRADE_DISABLED_403")
    assert plan_of(account) == BASICO_ID
    assert OutboxMessageModel.objects.filter(aggregate_id=str(account)).count() == 0


def test_given_basico_when_upgrade_via_use_case_then_pro_in_the_database_and_one_outbox_event() -> None:
    account = provision_basico()

    upgrade_to_pro_via_use_case(account)

    assert plan_of(account) == PRO_ID
    (event,) = OutboxMessageModel.objects.filter(aggregate_id=str(account))
    assert event.published_at is None
    assert event.event_type == "plan.entitlements.changed"
    assert event.payload["payload"]["tier"] == "PRO"
    assert event.payload["payload"]["maxActiveLinks"] == -1
    assert event.payload["eventId"] == str(event.id)


def test_given_upgrade_then_downgrade_when_changed_then_event_versions_are_one_and_two() -> None:
    account = provision_basico()

    upgrade_to_pro_via_use_case(account)
    status, body = change_plan(account, "/api/v1/plans/downgrade")

    assert (status, body["tier"]) == (HTTPStatus.OK, "BASICO")
    assert plan_of(account) == BASICO_ID
    assert sorted(str(v) for v in versions_of(account)) == ["1", "2"]


def test_given_already_basico_when_downgrade_then_409_and_nothing_new_is_recorded() -> None:
    account = provision_basico()

    status, body = change_plan(account, "/api/v1/plans/downgrade")

    assert (status, body["code"]) == (HTTPStatus.CONFLICT, "ERR_INVALID_PLAN_TRANSITION_409")
    assert OutboxMessageModel.objects.filter(aggregate_id=str(account)).count() == 0


def test_given_an_unprovisioned_account_when_downgrade_then_409_not_ready() -> None:
    status, body = change_plan(AccountId(uuid4()), "/api/v1/plans/downgrade")

    assert (status, body["code"]) == (HTTPStatus.CONFLICT, "ERR_SUBSCRIPTION_NOT_READY_409")


class ExplodingOutbox(DjangoOutboxRepository):
    def append(self, message: OutboxMessage) -> None:
        raise RuntimeError("outbox insert failed")


def test_given_the_event_cannot_be_recorded_when_upgrading_then_the_plan_change_rolls_back() -> None:
    account = provision_basico()
    use_case = ChangePlanUseCase(
        ChangePlanPorts(
            subscriptions=DjangoSubscriptionRepository(),
            plan_definitions=DjangoPlanDefinitionRepository(),
            outbox=ExplodingOutbox(),
            unit_of_work=DjangoUnitOfWork(),
        )
    )

    with pytest.raises(RuntimeError):
        use_case.execute(ChangePlanCommand(account, UPGRADE_TO_PRO, NOW))

    assert plan_of(account) == BASICO_ID


def test_given_recorded_events_when_relayed_then_they_are_published_once_and_marked() -> None:
    account = provision_basico()
    upgrade_to_pro_via_use_case(account)
    publisher = RecordingEventPublisher()
    relay = RelayOutboxUseCase(
        RelayOutboxPorts(DjangoOutboxRepository(), publisher, DjangoUnitOfWork()), batch_size=10
    )

    first_run = relay.execute()
    second_run = relay.execute()

    assert (first_run, second_run) == (1, 0)
    assert publisher.sent[0].aggregate_id == str(account)
    assert OutboxMessageModel.objects.get(aggregate_id=str(account)).published_at is not None


def test_given_the_broker_is_down_when_relayed_then_the_event_stays_pending_with_an_attempt() -> None:
    account = provision_basico()
    upgrade_to_pro_via_use_case(account)
    relay = RelayOutboxUseCase(
        RelayOutboxPorts(DjangoOutboxRepository(), RecordingEventPublisher(accept=0), DjangoUnitOfWork()),
        batch_size=10,
    )

    relayed = relay.execute()

    stored = OutboxMessageModel.objects.get(aggregate_id=str(account))
    assert relayed == 0
    assert (stored.published_at, stored.attempts) == (None, 1)


def test_given_pro_when_post_cancel_then_keeps_pro_until_expiry_job_runs_after_period_end() -> None:
    account = AccountId(uuid4())
    pro = DjangoPlanDefinitionRepository().get_by_tier(PlanTier.PRO)
    sub = Subscription.provision(account, pro, NOW).settle_payment(NOW)
    DjangoSubscriptionRepository().add_if_absent(sub)

    status_first, body_first = change_plan(account, "/api/v1/plans/cancel")
    status_second, _ = change_plan(account, "/api/v1/plans/cancel")

    assert (status_first, status_second) == (HTTPStatus.OK, HTTPStatus.OK)
    assert body_first["tier"] == "PRO"
    assert body_first["cancelAtPeriodEnd"] is True
    assert OutboxMessageModel.objects.filter(aggregate_id=str(account)).count() == 0

    expiry = ExpireSubscriptionsUseCase(
        ExpireSubscriptionsPorts(DjangoSubscriptionRepository(), DjangoUnitOfWork()),
        ChangePlanUseCase(
            ChangePlanPorts(
                DjangoSubscriptionRepository(),
                DjangoPlanDefinitionRepository(),
                DjangoOutboxRepository(),
                DjangoUnitOfWork(),
            )
        ),
    )
    assert expiry.execute(lambda: NOW + timedelta(days=29)) == 0
    assert expiry.execute(lambda: NOW + timedelta(days=30)) == 1
    assert expiry.execute(lambda: NOW + timedelta(days=30)) == 0
    assert plan_of(account) == BASICO_ID
    assert OutboxMessageModel.objects.filter(aggregate_id=str(account)).count() == 1


def test_given_past_due_when_expiry_job_runs_then_downgrades_after_7_days_once() -> None:
    account = AccountId(uuid4())
    pro = DjangoPlanDefinitionRepository().get_by_tier(PlanTier.PRO)
    overdue = Subscription.provision(account, pro, NOW).fail_payment(NOW)
    DjangoSubscriptionRepository().add_if_absent(overdue)

    expiry = ExpireSubscriptionsUseCase(
        ExpireSubscriptionsPorts(DjangoSubscriptionRepository(), DjangoUnitOfWork()),
        ChangePlanUseCase(
            ChangePlanPorts(
                DjangoSubscriptionRepository(),
                DjangoPlanDefinitionRepository(),
                DjangoOutboxRepository(),
                DjangoUnitOfWork(),
            )
        ),
    )
    assert expiry.execute(lambda: NOW + timedelta(days=6)) == 0
    assert expiry.execute(lambda: NOW + timedelta(days=8)) == 1
    assert expiry.execute(lambda: NOW + timedelta(days=8)) == 0
    assert plan_of(account) == BASICO_ID
    assert OutboxMessageModel.objects.filter(aggregate_id=str(account)).count() == 1
