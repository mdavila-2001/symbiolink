import json
from http import HTTPStatus
from uuid import uuid4

import pytest
from django.http import JsonResponse
from django.test import RequestFactory

from plans.application.use_cases.broadcast_tier_limits_use_case import (
    BroadcastLimitsPorts,
    BroadcastTierLimitsUseCase,
)
from plans.application.use_cases.update_plan_limits_use_case import (
    UpdatePlanLimitsPorts,
    UpdatePlanLimitsUseCase,
)
from plans.domain.models.identifiers import AccountId
from plans.domain.models.subscription import Subscription
from plans.domain.strategies.plan_strategy_registry import PlanStrategyRegistry
from plans.interfaces.api.security import ACCOUNT_ID_HEADER, ADMIN_ROLE, USER_ROLE_HEADER
from plans.interfaces.api.views import AdminPlanLimitsView
from tests.fakes.outbox import InMemoryOutboxRepository
from tests.fakes.repositories import (
    BASICO_PLAN,
    PRO_PLAN,
    STARTED_AT,
    InMemoryPlanDefinitionRepository,
    InMemorySubscriptionRepository,
    RecordingUnitOfWork,
)

ADMIN_ID = AccountId(uuid4())


def _patch(
    tier: str,
    body: object,
    headers: dict[str, str] | None = None,
    use_case: UpdatePlanLimitsUseCase | None = None,
) -> tuple[JsonResponse, dict[str, object]]:
    resolved = use_case or _build_use_case()[0]
    raw = body if isinstance(body, str) else json.dumps(body)
    req = RequestFactory().generic(
        "PATCH",
        f"/api/v1/admin/plans/{tier}/limits",
        data=raw,
        content_type="application/json",
        headers=headers
        if headers is not None
        else {ACCOUNT_ID_HEADER: str(ADMIN_ID), USER_ROLE_HEADER: ADMIN_ROLE},
    )
    response = AdminPlanLimitsView.as_view(use_case=resolved)(req, tier=tier)
    assert isinstance(response, JsonResponse)
    return response, json.loads(response.content)


def _build_use_case() -> tuple[UpdatePlanLimitsUseCase, InMemoryOutboxRepository]:
    plans = InMemoryPlanDefinitionRepository(BASICO_PLAN, PRO_PLAN)
    subs = InMemorySubscriptionRepository()
    subs.add_if_absent(Subscription.provision(AccountId(uuid4()), PRO_PLAN, STARTED_AT))
    outbox = InMemoryOutboxRepository()
    unit_of_work = RecordingUnitOfWork()
    broadcast = BroadcastTierLimitsUseCase(
        BroadcastLimitsPorts(plans, subs, outbox, unit_of_work),
        PlanStrategyRegistry.with_defaults(),
    )
    uc = UpdatePlanLimitsUseCase(UpdatePlanLimitsPorts(plans, unit_of_work, broadcast))
    return uc, outbox


def test_given_admin_and_valid_payload_when_patch_limits_then_200_and_outbox_queued() -> None:
    uc, outbox = _build_use_case()
    response, body = _patch(
        "PRO", {"maxProfiles": 12, "maxActiveLinks": 100, "maxCustomTemplates": 3}, use_case=uc
    )

    assert response.status_code == HTTPStatus.OK
    assert body == {
        "tier": "PRO",
        "name": "Plan Profesional",
        "maxProfiles": 12,
        "maxActiveLinks": 100,
        "maxCustomTemplates": 3,
        "updatedAccounts": 1,
        "outboxEventsQueued": 1,
    }
    assert len(outbox.messages) == 1


def test_given_missing_account_header_when_patch_then_401() -> None:
    response, body = _patch("PRO", {"maxProfiles": 10, "maxActiveLinks": -1}, headers={})

    assert response.status_code == HTTPStatus.UNAUTHORIZED
    assert body["code"] == "ERR_UNAUTHENTICATED_401"


def test_given_non_admin_role_when_patch_then_403_problem_json() -> None:
    response, body = _patch(
        "PRO",
        {"maxProfiles": 10, "maxActiveLinks": -1},
        headers={ACCOUNT_ID_HEADER: str(ADMIN_ID), USER_ROLE_HEADER: "ROLE_USER"},
    )

    assert response.status_code == HTTPStatus.FORBIDDEN
    assert body["code"] == "ERR_FORBIDDEN_403"


def test_given_unknown_tier_when_patch_then_404() -> None:
    response, body = _patch("DIAMOND", {"maxProfiles": 10, "maxActiveLinks": -1})

    assert response.status_code == HTTPStatus.NOT_FOUND
    assert body["code"] == "ERR_NOT_FOUND_404"


@pytest.mark.parametrize(
    "payload",
    [
        {"maxProfiles": 0, "maxActiveLinks": 10},
        {"maxProfiles": -1, "maxActiveLinks": 10},
        {"maxProfiles": 5, "maxActiveLinks": 0},
        {"maxProfiles": 5, "maxActiveLinks": -2},
        {"maxProfiles": True, "maxActiveLinks": 10},
        {"maxProfiles": 5},
        "not-json",
        [1, 2],
    ],
)
def test_given_invalid_payload_when_patch_then_422_problem_json(payload: object) -> None:
    response, body = _patch("PRO", payload)

    assert response.status_code == HTTPStatus.UNPROCESSABLE_ENTITY
    assert body["code"] == "ERR_VALIDATION_422"
