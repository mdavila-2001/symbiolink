from django.urls import URLPattern, path

from media_assets.interfaces.api.views import HealthView, UploadImageView

urlpatterns: list[URLPattern] = [
    path("api/v1/media/upload", UploadImageView.as_view(), name="media-upload"),
    path("health", HealthView.as_view(), name="health"),
]
