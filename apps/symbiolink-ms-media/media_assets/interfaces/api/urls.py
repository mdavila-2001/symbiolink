from django.urls import URLPattern, path

from media_assets.interfaces.api.views import HealthView, PublicImageView, UploadImageView

urlpatterns: list[URLPattern] = [
    path("api/v1/media/upload", UploadImageView.as_view(), name="media-upload"),
    path("api/v1/media/files/<path:key>", PublicImageView.as_view(), name="media-public-image"),
    path("health", HealthView.as_view(), name="health"),
]
