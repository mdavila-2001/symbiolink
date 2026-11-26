from django.urls import URLPattern, path

from plans.interfaces.api.views import (
    AdminAssignAccountPlanView,
    AdminListAccountPlansView,
    AdminPlanLimitsView,
    CancelPlanView,
    DowngradePlanView,
    HealthView,
    PlanCatalogView,
    PlanMeView,
    UpgradePlanView,
)

urlpatterns: list[URLPattern] = [
    path("api/v1/plans", PlanCatalogView.as_view(), name="plan-catalog"),
    path("api/v1/plans/me", PlanMeView.as_view(), name="plan-me"),
    path("api/v1/plans/upgrade", UpgradePlanView.as_view(), name="plan-upgrade"),
    path("api/v1/plans/downgrade", DowngradePlanView.as_view(), name="plan-downgrade"),
    path("api/v1/plans/cancel", CancelPlanView.as_view(), name="plan-cancel"),
    path(
        "api/v1/admin/plans/accounts",
        AdminListAccountPlansView.as_view(),
        name="admin-list-account-plans",
    ),
    path(
        "api/v1/admin/plans/accounts/<str:account_id>",
        AdminAssignAccountPlanView.as_view(),
        name="admin-assign-account-plan",
    ),
    path(
        "api/v1/admin/plans/<str:tier>/limits",
        AdminPlanLimitsView.as_view(),
        name="admin-plan-limits",
    ),
    path("health", HealthView.as_view(), name="health"),
]
