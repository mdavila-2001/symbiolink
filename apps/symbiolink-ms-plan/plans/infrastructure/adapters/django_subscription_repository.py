from django.db import connection

from plans.domain.models.identifiers import AccountId
from plans.domain.models.subscription import (
    MissingSubscription,
    Subscription,
    SubscriptionLookup,
)
from plans.domain.ports.subscription_repository import SubscriptionRepository
from plans.infrastructure.persistence.mappers import to_db_period_end, to_subscription
from plans.infrastructure.persistence.models import SubscriptionModel

INSERT_SUBSCRIPTION_SQL = """
    INSERT INTO plan_core.subscriptions
        (id, account_id, plan_definition_id, status, current_period_start, current_period_end)
    VALUES (%s, %s, %s, %s, %s, %s)
    ON CONFLICT (account_id) DO NOTHING
"""


class DjangoSubscriptionRepository(SubscriptionRepository):
    def find_by_account(self, account_id: AccountId) -> SubscriptionLookup:
        row = (
            SubscriptionModel.objects.select_related("plan_definition")
            .filter(account_id=account_id)
            .first()
        )
        return MissingSubscription(account_id) if row is None else to_subscription(row)

    def add_if_absent(self, subscription: Subscription) -> None:
        parameters = (
            subscription.id,
            subscription.account_id,
            subscription.plan.id,
            subscription.status.value,
            subscription.period.start,
            to_db_period_end(subscription.period),
        )
        with connection.cursor() as cursor:
            cursor.execute(INSERT_SUBSCRIPTION_SQL, parameters)
