import json
from http import HTTPStatus

from django.test import Client
from django.urls import resolve

from plans.interfaces.api.views import (
    AdminPlanLimitsView,
    CancelPlanView,
    HealthView,
    PlanMeView,
)

VIEW_CLASS_ATTRIBUTE = "view_class"  # set by View.as_view() on the callable it returns


def test_given_plans_me_path_when_resolve_then_plan_me_view() -> None:
    assert getattr(resolve("/api/v1/plans/me").func, VIEW_CLASS_ATTRIBUTE) is PlanMeView


def test_given_admin_plan_limits_path_when_resolve_then_admin_plan_limits_view() -> None:
    assert (
        getattr(resolve("/api/v1/admin/plans/PRO/limits").func, VIEW_CLASS_ATTRIBUTE)
        is AdminPlanLimitsView
    )


def test_given_plans_cancel_path_when_resolve_then_cancel_plan_view() -> None:
    assert getattr(resolve("/api/v1/plans/cancel").func, VIEW_CLASS_ATTRIBUTE) is CancelPlanView


def test_given_health_path_when_resolve_then_health_view() -> None:
    assert getattr(resolve("/health").func, VIEW_CLASS_ATTRIBUTE) is HealthView


def test_given_unknown_path_when_get_then_404_problem_json() -> None:
    response = Client().get("/api/v1/nothing-here")

    assert response.status_code == HTTPStatus.NOT_FOUND
    assert response["Content-Type"] == "application/problem+json"
    assert json.loads(response.content)["code"] == "ERR_NOT_FOUND_404"
