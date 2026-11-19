import json
from http import HTTPStatus
from uuid import uuid4

from django.http import JsonResponse
from django.test import RequestFactory

from plans.application.use_cases.assign_account_plan_use_case import (
    AssignAccountPlanPorts,
    AssignAccountPlanUseCase,
)
from plans.application.use_cases.list_plan_definitions_use_case import ListPlanDefinitionsUseCase
from plans.domain.models.identifiers import AccountId
from plans.domain.strategies.plan_strategy_registry import PlanStrategyRegistry
from plans.interfaces.api.security import ACCOUNT_ID_HEADER, ADMIN_ROLE, USER_ROLE_HEADER
from plans.interfaces.api.views import AdminAssignAccountPlanView, PlanCatalogView
from tests.fakes.outbox import InMemoryOutboxRepository
from tests.fakes.repositories import (
    BASICO_PLAN,
    ENTERPRISE_PLAN,
    PRO_PLAN,
    InMemoryPlanDefinitionRepository,
    InMemorySubscriptionRepository,
    RecordingUnitOfWork,
)


def test_given_authenticated_user_when_get_plans_catalog_then_200_with_items() -> None:
    repo = InMemoryPlanDefinitionRepository(BASICO_PLAN, PRO_PLAN, ENTERPRISE_PLAN)
    uc = ListPlanDefinitionsUseCase(repo, PlanStrategyRegistry.with_defaults())
    req = RequestFactory().get("/api/v1/plans", headers={ACCOUNT_ID_HEADER: str(uuid4())})

    res = PlanCatalogView.as_view(use_case=uc)(req)

    assert isinstance(res, JsonResponse)
    assert res.status_code == HTTPStatus.OK
    items = json.loads(res.content)["items"]
    assert [item["tier"] for item in items] == ["BASICO", "PRO", "ENTERPRISE"]


def test_given_missing_auth_when_get_plans_catalog_then_401() -> None:
    repo = InMemoryPlanDefinitionRepository(BASICO_PLAN, PRO_PLAN)
    uc = ListPlanDefinitionsUseCase(repo, PlanStrategyRegistry.with_defaults())
    req = RequestFactory().get("/api/v1/plans")

    res = PlanCatalogView.as_view(use_case=uc)(req)

    assert res.status_code == HTTPStatus.UNAUTHORIZED


def test_given_admin_when_assign_account_plan_then_200_and_non_admin_403() -> None:
    plans = InMemoryPlanDefinitionRepository(BASICO_PLAN, PRO_PLAN, ENTERPRISE_PLAN)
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
