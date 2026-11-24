import json
from http import HTTPStatus
from uuid import UUID, uuid4

from django.http import JsonResponse
from django.test import Client, RequestFactory

from plans.application.use_cases.cancel_subscription_use_case import (
    CancelSubscriptionPorts,
    CancelSubscriptionUseCase,
)
from plans.application.use_cases.change_plan_use_case import ChangePlanPorts, ChangePlanUseCase
from plans.application.use_cases.get_account_plan_use_case import GetAccountPlanUseCase
from plans.domain.models.identifiers import AccountId
from plans.domain.models.subscription import Subscription
from plans.domain.strategies.plan_strategy_registry import PlanStrategyRegistry
from plans.interfaces.api.security import ACCOUNT_ID_HEADER
from plans.interfaces.api.views import (
    CancelPlanView,
    DowngradePlanView,
    PlanChangeView,
    UpgradePlanView,
)
from tests.fakes.outbox import InMemoryOutboxRepository
from tests.fakes.repositories import (
    BASICO_PLAN,
    PRO_PLAN,
    STARTED_AT,
    InMemoryPlanDefinitionRepository,
    InMemorySubscriptionRepository,
    RecordingUnitOfWork,
)

UPGRADE = "/api/v1/plans/upgrade"
DOWNGRADE = "/api/v1/plans/downgrade"
CANCEL = "/api/v1/plans/cancel"


class World:
    def __init__(self) -> None:
        self.subscriptions = InMemorySubscriptionRepository()
        self.outbox = InMemoryOutboxRepository()
        unit_of_work = RecordingUnitOfWork()
        self.change = ChangePlanUseCase(
            ChangePlanPorts(
                self.subscriptions,
                InMemoryPlanDefinitionRepository(),
                self.outbox,
                unit_of_work,
            )
        )
        self.cancel = CancelSubscriptionUseCase(
            CancelSubscriptionPorts(self.subscriptions, unit_of_work)
        )
        self.read = GetAccountPlanUseCase(self.subscriptions, PlanStrategyRegistry.with_defaults())

    def subscribe(self, plan: Subscription) -> AccountId:
        self.subscriptions.add_if_absent(plan)
        return plan.account_id


def post(
    world: World,
    view: type[PlanChangeView],
    path: str,
    account: UUID,
) -> tuple[JsonResponse, dict[str, object]]:
    request = RequestFactory().post(path, headers={ACCOUNT_ID_HEADER: str(account)})
    response = view.as_view(change_use_case=world.change, plan_use_case=world.read)(request)
    assert isinstance(response, JsonResponse)
    body: dict[str, object] = json.loads(response.content)
    return response, body


def post_upgrade(account: UUID) -> tuple[JsonResponse, dict[str, object]]:
    request = RequestFactory().post(UPGRADE, headers={ACCOUNT_ID_HEADER: str(account)})
    response = UpgradePlanView.as_view()(request)
    assert isinstance(response, JsonResponse)
    body: dict[str, object] = json.loads(response.content)
    return response, body


def test_given_basico_when_post_upgrade_then_403_direct_upgrade_disabled_and_no_event() -> None:
    world = World()
    account = world.subscribe(Subscription.provision(AccountId(uuid4()), BASICO_PLAN, STARTED_AT))

    response, body = post_upgrade(account)

    assert response.status_code == HTTPStatus.FORBIDDEN
    assert body["code"] == "ERR_DIRECT_UPGRADE_DISABLED_403"
    assert response["Content-Type"] == "application/problem+json"
    assert world.outbox.messages == []


def test_given_pro_when_post_downgrade_then_200_with_the_basico_plan() -> None:
    world = World()
    account = world.subscribe(Subscription.provision(AccountId(uuid4()), PRO_PLAN, STARTED_AT))

    response, body = post(world, DowngradePlanView, DOWNGRADE, account)

    assert response.status_code == HTTPStatus.OK
    assert (body["tier"], body["price"]) == ("BASICO", 0.0)


def test_given_basico_when_post_downgrade_then_409_invalid_transition() -> None:
    world = World()
    account = world.subscribe(Subscription.provision(AccountId(uuid4()), BASICO_PLAN, STARTED_AT))

    response, body = post(world, DowngradePlanView, DOWNGRADE, account)

    assert (response.status_code, body["code"]) == (HTTPStatus.CONFLICT, "ERR_INVALID_PLAN_TRANSITION_409")


def test_given_no_subscription_when_post_downgrade_then_409_not_ready_with_retry_after() -> None:
    response, body = post(World(), DowngradePlanView, DOWNGRADE, uuid4())

    assert response.status_code == HTTPStatus.CONFLICT
    assert body["code"] == "ERR_SUBSCRIPTION_NOT_READY_409"
    assert response["Retry-After"] == "5"


def test_given_missing_header_when_post_through_the_url_conf_then_401_without_the_database() -> None:
    for path in (UPGRADE, DOWNGRADE, CANCEL):
        response = Client().post(path)

        assert response.status_code == HTTPStatus.UNAUTHORIZED
        assert json.loads(response.content)["code"] == "ERR_UNAUTHENTICATED_401"


def test_given_get_on_a_change_endpoint_then_405() -> None:
    assert Client().get(UPGRADE).status_code == HTTPStatus.METHOD_NOT_ALLOWED


def post_cancel(world: World, account: UUID) -> tuple[JsonResponse, dict[str, object]]:
    request = RequestFactory().post(CANCEL, headers={ACCOUNT_ID_HEADER: str(account)})
    response = CancelPlanView.as_view(
        cancel_use_case=world.cancel, plan_use_case=world.read
    )(request)
    assert isinstance(response, JsonResponse)
    body: dict[str, object] = json.loads(response.content)
    return response, body


def test_given_pro_when_post_cancel_then_200_with_cancel_at_period_end_true_and_pro_kept() -> None:
    world = World()
    account = world.subscribe(
        Subscription.provision(AccountId(uuid4()), PRO_PLAN, STARTED_AT).settle_payment(STARTED_AT)
    )

    response, body = post_cancel(world, account)

    assert response.status_code == HTTPStatus.OK
    assert body["tier"] == "PRO"
    assert body["cancelAtPeriodEnd"] is True
    assert world.outbox.messages == []


def test_given_basico_when_post_cancel_then_409_invalid_transition() -> None:
    world = World()
    account = world.subscribe(Subscription.provision(AccountId(uuid4()), BASICO_PLAN, STARTED_AT))

    response, body = post_cancel(world, account)

    assert (response.status_code, body["code"]) == (
        HTTPStatus.CONFLICT,
        "ERR_INVALID_PLAN_TRANSITION_409",
    )


def test_given_no_subscription_when_post_cancel_then_409_not_ready_with_retry_after() -> None:
    response, body = post_cancel(World(), uuid4())

    assert response.status_code == HTTPStatus.CONFLICT
    assert body["code"] == "ERR_SUBSCRIPTION_NOT_READY_409"
    assert response["Retry-After"] == "5"
