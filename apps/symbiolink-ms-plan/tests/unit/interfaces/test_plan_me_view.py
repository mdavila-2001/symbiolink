import json
from http import HTTPStatus
from uuid import UUID, uuid4

from django.http import JsonResponse
from django.test import Client, RequestFactory

from plans.application.use_cases.get_account_plan_use_case import GetAccountPlanUseCase
from plans.domain.models.identifiers import AccountId
from plans.domain.models.subscription import Subscription
from plans.domain.strategies.plan_strategy_registry import PlanStrategyRegistry
from plans.interfaces.api.security import ACCOUNT_ID_HEADER
from plans.interfaces.api.views import PlanMeView
from tests.fakes.repositories import (
    BASICO_PLAN,
    PRO_PLAN,
    STARTED_AT,
    InMemorySubscriptionRepository,
)

PATH = "/api/v1/plans/me"


def call(
    account: UUID, repository: InMemorySubscriptionRepository
) -> tuple[JsonResponse, dict[str, object]]:
    use_case = GetAccountPlanUseCase(repository, PlanStrategyRegistry.with_defaults())
    request = RequestFactory().get(PATH, headers={ACCOUNT_ID_HEADER: str(account)})
    response = PlanMeView.as_view(use_case=use_case)(request)
    assert isinstance(response, JsonResponse)
    body: dict[str, object] = json.loads(response.content)
    return response, body


def test_given_basic_subscription_when_get_then_200_with_the_contract_shape() -> None:
    account = AccountId(uuid4())
    repository = InMemorySubscriptionRepository()
    subscription = Subscription.provision(account, BASICO_PLAN, STARTED_AT)
    repository.add_if_absent(subscription)

    response, body = call(account, repository)

    assert response.status_code == HTTPStatus.OK
    assert body == {
        "subscriptionId": str(subscription.id),
        "accountId": str(account),
        "tier": "BASICO",
        "name": "Plan Básico",
        "status": "ACTIVE",
        "price": 0.0,
        "currency": "USD",
        "currentPeriodStart": "2026-11-01T12:00:00Z",
        "currentPeriodEnd": None,
        "cancelAtPeriodEnd": False,
        "pastDueSince": None,
        "entitlements": {
            "maxProfiles": 1,
            "maxActiveLinks": 5,
            "maxCustomTemplates": 0,
            "premiumTemplates": False,
            "removeBranding": False,
            "scheduledLinks": False,
            "advancedAnalytics": False,
        },
    }


def test_given_pro_subscription_when_get_then_unlimited_links_are_minus_one() -> None:
    account = AccountId(uuid4())
    repository = InMemorySubscriptionRepository()
    repository.add_if_absent(Subscription.provision(account, PRO_PLAN, STARTED_AT))

    _, body = call(account, repository)

    assert body["tier"] == "PRO"
    entitlements = body["entitlements"]
    assert isinstance(entitlements, dict)
    assert entitlements["maxActiveLinks"] == -1
    assert entitlements["maxProfiles"] == 10


def test_given_no_subscription_when_get_then_409_problem_json_with_retry_after() -> None:
    response, body = call(uuid4(), InMemorySubscriptionRepository())

    assert response.status_code == HTTPStatus.CONFLICT
    assert body["code"] == "ERR_SUBSCRIPTION_NOT_READY_409"
    assert body["instance"] == PATH
    assert response["Retry-After"] == "5"
    assert response["Content-Type"] == "application/problem+json"


def test_given_missing_header_when_get_through_the_url_conf_then_401_without_the_database() -> None:
    # pytest-django blocks database access here, so a 401 proves no port was used.
    response = Client().get(PATH)

    assert response.status_code == HTTPStatus.UNAUTHORIZED
    assert response["Content-Type"] == "application/problem+json"
    assert json.loads(response.content)["code"] == "ERR_UNAUTHENTICATED_401"


def test_given_invalid_header_when_get_through_the_url_conf_then_401() -> None:
    response = Client().get(PATH, headers={ACCOUNT_ID_HEADER: "nope"})

    assert response.status_code == HTTPStatus.UNAUTHORIZED
