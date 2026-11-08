from django.urls import URLPattern, path

from plans.interfaces.api.views import HealthView, PlanMeView

urlpatterns: list[URLPattern] = [
    path("api/v1/plans/me", PlanMeView.as_view(), name="plan-me"),
    path("health", HealthView.as_view(), name="health"),
]
