from django.db import connection
from django.db.models import QuerySet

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
UPDATE_PLAN_SQL = """
    UPDATE plan_core.subscriptions
    SET plan_definition_id = %s, updated_at = CURRENT_TIMESTAMP
    WHERE id = %s AND account_id = %s
"""
UPDATE_STATUS_SQL = """
    UPDATE plan_core.subscriptions
    SET status = %s, updated_at = CURRENT_TIMESTAMP
    WHERE id = %s AND account_id = %s
"""


class DjangoSubscriptionRepository(SubscriptionRepository):
    def find_by_account(self, account_id: AccountId) -> SubscriptionLookup:
        return _lookup(SubscriptionModel.objects.all(), account_id)

    def find_by_account_for_update(self, account_id: AccountId) -> SubscriptionLookup:
        # Locks only the subscription row ("self"), not the joined plan definition.
        locked = SubscriptionModel.objects.select_for_update(of=("self",))
        return _lookup(locked, account_id)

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

    def replace_status(self, subscription: Subscription) -> None:
        parameters = (subscription.status.value, subscription.id, subscription.account_id)
        with connection.cursor() as cursor:
            cursor.execute(UPDATE_STATUS_SQL, parameters)

    def replace_plan(self, subscription: Subscription) -> None:
        # Matched by (id, account_id): never by id alone (anti-IDOR tuple).
        parameters = (subscription.plan.id, subscription.id, subscription.account_id)
        with connection.cursor() as cursor:
            cursor.execute(UPDATE_PLAN_SQL, parameters)


def _lookup(queryset: QuerySet[SubscriptionModel], account_id: AccountId) -> SubscriptionLookup:
    row = queryset.select_related("plan_definition").filter(account_id=account_id).first()
    return MissingSubscription(account_id) if row is None else to_subscription(row)
