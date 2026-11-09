"""URL configuration for symbiolink-ms-media.

The upload endpoint (POST /api/v1/media/upload) is added with the interfaces layer.
"""

from django.urls import URLPattern, URLResolver

urlpatterns: list[URLPattern | URLResolver] = []
