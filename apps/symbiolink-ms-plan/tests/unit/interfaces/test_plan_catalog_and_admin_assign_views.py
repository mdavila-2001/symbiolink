import json
from http import HTTPStatus
from uuid import uuid4

from django.http import JsonResponse
from django.test import RequestFactory

from plans.application.use_cases.assign_account_plan_use_case import (
    AssignAccountPlanPorts,
    AssignAccountPlanUseCase,
)
from plans.application.use_cases.list_account_plans_use_case import ListAccountPlansUseCase
from plans.application.use_cases.list_plan_definitions_use_case import ListPlanDefinitionsUseCase
from plans.domain.models.identifiers import AccountId
from plans.domain.models.subscription import Subscription
from plans.domain.ports.subscription_repository import DEFAULT_ACCOUNT_BATCH_LIMIT
from plans.domain.strategies.plan_strategy_registry import PlanStrategyRegistry
from plans.interfaces.api.security import ACCOUNT_ID_HEADER, ADMIN_ROLE, USER_ROLE_HEADER
from plans.interfaces.api.views import (
    AdminAssignAccountPlanView,
    AdminListAccountPlansView,
    PlanCatalogView,
)
from tests.fakes.outbox import InMemoryOutboxRepository
from tests.fakes.repositories import (
    BASICO_PLAN,
    PRO_PLAN,
    STARTED_AT,
    ULTRA_PLAN,
    InMemoryPlanDefinitionRepository,
    InMemorySubscriptionRepository,
    RecordingUnitOfWork,
)


def test_given_authenticated_user_when_get_plans_catalog_then_200_with_items() -> None:
    repo = InMemoryPlanDefinitionRepository(BASICO_PLAN, PRO_PLAN, ULTRA_PLAN)
    uc = ListPlanDefinitionsUseCase(repo, PlanStrategyRegistry.with_defaults())
    req = RequestFactory().get("/api/v1/plans", headers={ACCOUNT_ID_HEADER: str(uuid4())})

    res = PlanCatalogView.as_view(use_case=uc)(req)

    assert isinstance(res, JsonResponse)
    assert res.status_code == HTTPStatus.OK
    items = json.loads(res.content)["items"]
    assert [item["tier"] for item in items] == ["BASICO", "PRO", "ULTRA"]


def test_given_missing_auth_when_get_plans_catalog_then_401() -> None:
    repo = InMemoryPlanDefinitionRepository(BASICO_PLAN, PRO_PLAN)
    uc = ListPlanDefinitionsUseCase(repo, PlanStrategyRegistry.with_defaults())
    req = RequestFactory().get("/api/v1/plans")

    res = PlanCatalogView.as_view(use_case=uc)(req)

    assert res.status_code == HTTPStatus.UNAUTHORIZED


def test_given_admin_when_assign_account_plan_then_200_and_non_admin_403() -> None:
    plans = InMemoryPlanDefinitionRepository(BASICO_PLAN, PRO_PLAN, ULTRA_PLAN)
    subs = InMemorySubscriptionRepository()
    outbox = InMemoryOutboxRepository()
    uc = AssignAccountPlanUseCase(
        AssignAccountPlanPorts(subs, plans, outbox, RecordingUnitOfWork())
    )
    target = str(uuid4())

    forbidden_req = RequestFactory().generic(
        "PATCH",
        f"/api/v1/admin/plans/accounts/{target}",
        data=json.dumps({"tier": "PRO"}),
        content_type="application/json",
        headers={ACCOUNT_ID_HEADER: str(uuid4()), USER_ROLE_HEADER: "ROLE_USER"},
    )
    forbidden_res = AdminAssignAccountPlanView.as_view(use_case=uc)(forbidden_req, account_id=target)
    assert forbidden_res.status_code == HTTPStatus.FORBIDDEN

    ok_req = RequestFactory().generic(
        "PATCH",
        f"/api/v1/admin/plans/accounts/{target}",
        data=json.dumps({"tier": "PRO"}),
        content_type="application/json",
        headers={ACCOUNT_ID_HEADER: str(uuid4()), USER_ROLE_HEADER: ADMIN_ROLE},
    )
    ok_res = AdminAssignAccountPlanView.as_view(use_case=uc)(ok_req, account_id=target)
    assert isinstance(ok_res, JsonResponse)
    assert ok_res.status_code == HTTPStatus.OK
    assert json.loads(ok_res.content)["tier"] == "PRO"
    assert len(outbox.messages) == 1


def _list_plans_response(ids: str, role: str | None = ADMIN_ROLE, repo: InMemorySubscriptionRepository | None = None):  # type: ignore[no-untyped-def]
    uc = ListAccountPlansUseCase(repo or InMemorySubscriptionRepository())
    headers = {} if role is None else {ACCOUNT_ID_HEADER: str(uuid4()), USER_ROLE_HEADER: role}
    request = RequestFactory().get("/api/v1/admin/plans/accounts", {"ids": ids}, headers=headers)
    return AdminListAccountPlansView.as_view(use_case=uc)(request)


def test_given_admin_when_list_account_plans_then_200_with_items() -> None:
    account = AccountId(uuid4())
    repo = InMemorySubscriptionRepository()
    repo.add_if_absent(Subscription.provision(account, PRO_PLAN, STARTED_AT))

    res = _list_plans_response(f"{account},{uuid4()}", repo=repo)

    assert res.status_code == HTTPStatus.OK
    assert json.loads(res.content) == {
        "items": [{"accountId": str(account), "tier": "PRO", "status": "ACTIVE"}]
    }


def test_given_no_ids_when_list_account_plans_then_200_with_empty_items() -> None:
    res = _list_plans_response("")

    assert res.status_code == HTTPStatus.OK
    assert json.loads(res.content) == {"items": []}


def test_given_missing_auth_when_list_account_plans_then_401() -> None:
    assert _list_plans_response(str(uuid4()), role=None).status_code == HTTPStatus.UNAUTHORIZED


def test_given_non_admin_when_list_account_plans_then_403() -> None:
    assert _list_plans_response(str(uuid4()), role="ROLE_USER").status_code == HTTPStatus.FORBIDDEN


def test_given_invalid_id_when_list_account_plans_then_422() -> None:
    assert _list_plans_response("not-a-uuid").status_code == HTTPStatus.UNPROCESSABLE_ENTITY


def test_given_too_many_ids_when_list_account_plans_then_422() -> None:
    ids = ",".join(str(uuid4()) for _ in range(DEFAULT_ACCOUNT_BATCH_LIMIT + 1))

    assert _list_plans_response(ids).status_code == HTTPStatus.UNPROCESSABLE_ENTITY
