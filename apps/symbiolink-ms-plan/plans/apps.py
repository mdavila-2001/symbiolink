from importlib import import_module

from django.apps import AppConfig

PERSISTENCE_MODELS_MODULE = "plans.infrastructure.persistence.models"


class PlansConfig(AppConfig):
    name = "plans"

    def ready(self) -> None:
        # Models live in the infrastructure layer instead of a root models.py;
        # importing them here makes the registry deterministic for `check`,
        # introspection and the django-stubs plugin.
        import_module(PERSISTENCE_MODELS_MODULE)
