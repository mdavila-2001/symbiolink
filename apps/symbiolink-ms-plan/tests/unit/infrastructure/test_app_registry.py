import pytest
from django.apps import apps

EXPECTED_TABLES = {
    "PlanDefinitionModel": "plan_definitions",
    "PlanFeatureModel": "plan_features",
    "SubscriptionModel": "subscriptions",
    "InboxEventModel": "inbox_events",
    "OutboxMessageModel": "outbox_messages",
}


@pytest.mark.parametrize(("model_name", "table"), sorted(EXPECTED_TABLES.items()))
def test_given_django_setup_when_get_model_then_it_is_unmanaged_on_the_ddl_table(
    model_name: str, table: str
) -> None:
    model = apps.get_model("plans", model_name)

    assert model._meta.managed is False
    assert model._meta.db_table == table
