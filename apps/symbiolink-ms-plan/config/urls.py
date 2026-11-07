"""URL configuration for symbiolink-ms-plan."""

from django.urls import URLPattern, URLResolver, include, path

urlpatterns: list[URLPattern | URLResolver] = [
    path("", include("plans.interfaces.api.urls")),
]

handler404 = "plans.interfaces.api.problem_details.not_found_handler"
handler500 = "plans.interfaces.api.problem_details.server_error_handler"
