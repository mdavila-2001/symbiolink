from django.urls import URLPattern, path

from plans.interfaces.api.views import DowngradePlanView, HealthView, PlanMeView, UpgradePlanView

urlpatterns: list[URLPattern] = [
    path("api/v1/plans/me", PlanMeView.as_view(), name="plan-me"),
    path("api/v1/plans/upgrade", UpgradePlanView.as_view(), name="plan-upgrade"),
    path("api/v1/plans/downgrade", DowngradePlanView.as_view(), name="plan-downgrade"),
    path("health", HealthView.as_view(), name="health"),
]
