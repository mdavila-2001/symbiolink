"""URL configuration for symbiolink-ms-media."""

from django.urls import URLPattern, URLResolver, include, path

urlpatterns: list[URLPattern | URLResolver] = [
    path("", include("media_assets.interfaces.api.urls")),
]

handler404 = "media_assets.interfaces.api.problem_details.not_found_handler"
handler500 = "media_assets.interfaces.api.problem_details.server_error_handler"
