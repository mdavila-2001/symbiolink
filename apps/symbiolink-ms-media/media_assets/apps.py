from importlib import import_module

from django.apps import AppConfig

PERSISTENCE_MODELS_MODULE = "media_assets.infrastructure.persistence.models"


class MediaAssetsConfig(AppConfig):
    name = "media_assets"

    def ready(self) -> None:
        # Models live in the infrastructure layer instead of a root models.py; importing
        # them here keeps the registry deterministic for `check` and the django-stubs plugin.
        import_module(PERSISTENCE_MODELS_MODULE)
