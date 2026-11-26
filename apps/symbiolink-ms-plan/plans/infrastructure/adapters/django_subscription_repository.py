from datetime import datetime, timedelta

from django.db import connection
from django.db.models import Q, QuerySet

from plans.domain.models.identifiers import AccountId
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.subscription import (
    DEFAULT_GRACE_PERIOD_DAYS,
    NOT_PAST_DUE,
    MissingSubscription,
    Subscription,
    SubscriptionLookup,
)
from plans.domain.ports.subscription_repository import (
    BATCH_START_ACCOUNT_ID,
    DEFAULT_ACCOUNT_BATCH_LIMIT,
    SubscriptionRepository,
)
from plans.infrastructure.persistence.mappers import (
    to_db_last_event_occurred_at,
    to_db_last_payment_id,
    to_db_last_payment_occurred_at,
    to_db_past_due_since,
    to_db_period_end,
    to_subscription,
)
from plans.infrastructure.persistence.models import SubscriptionModel

INSERT_SUBSCRIPTION_SQL = """
    INSERT INTO plan_core.subscriptions
        (id, account_id, plan_definition_id, status, current_period_start, current_period_end, cancel_at_period_end, past_due_since, last_payment_id, last_payment_occurred_at, last_event_occurred_at)
    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
    ON CONFLICT (account_id) DO NOTHING
"""
UPDATE_PLAN_SQL = """
    UPDATE plan_core.subscriptions
    SET plan_definition_id = %s,
        status = %s,
        current_period_start = %s,
        current_period_end = %s,
        cancel_at_period_end = %s,
        past_due_since = %s,
        last_payment_id = %s,
        last_payment_occurred_at = %s,
        last_event_occurred_at = %s,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = %s AND account_id = %s
"""
UPDATE_STATUS_SQL = """
    UPDATE plan_core.subscriptions
    SET status = %s,
        current_period_start = %s,
        current_period_end = %s,
        cancel_at_period_end = %s,
        past_due_since = %s,
        last_payment_id = %s,
        last_payment_occurred_at = %s,
        last_event_occurred_at = %s,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = %s AND account_id = %s
"""


class DjangoSubscriptionRepository(SubscriptionRepository):
    def find_by_account(self, account_id: AccountId) -> SubscriptionLookup:
        return _lookup(SubscriptionModel.objects.all(), account_id)

    def find_by_accounts(self, account_ids: list[AccountId]) -> list[Subscription]:
        rows = SubscriptionModel.objects.select_related("plan_definition").filter(
            account_id__in=account_ids
        )
        return [to_subscription(row) for row in rows]

    def find_by_account_for_update(self, account_id: AccountId) -> SubscriptionLookup:
        # Lock only the subscription row without joining plan_definitions: in PostgreSQL
        # READ COMMITTED, an INNER JOIN + FOR UPDATE OF self drops the row in EvalPlanQual
        # when a concurrent transaction updates plan_definition_id.
        row = SubscriptionModel.objects.select_for_update().filter(account_id=account_id).first()
        if row is None:
            return MissingSubscription(account_id)
        _ = row.plan_definition
        return to_subscription(row)

    def add_if_absent(self, subscription: Subscription) -> None:
        parameters = (
            subscription.id,
            subscription.account_id,
            subscription.plan.id,
            subscription.status.value,
            subscription.period.start,
            to_db_period_end(subscription.period),
            subscription.cancel_at_period_end,
            to_db_past_due_since(subscription),
            to_db_last_payment_id(subscription),
            to_db_last_payment_occurred_at(subscription),
            to_db_last_event_occurred_at(subscription),
        )
        with connection.cursor() as cursor:
            cursor.execute(INSERT_SUBSCRIPTION_SQL, parameters)

    def replace_status(self, subscription: Subscription) -> None:
        parameters = (
            subscription.status.value,
            subscription.period.start,
            to_db_period_end(subscription.period),
            subscription.cancel_at_period_end,
            to_db_past_due_since(subscription),
            to_db_last_payment_id(subscription),
            to_db_last_payment_occurred_at(subscription),
            to_db_last_event_occurred_at(subscription),
            subscription.id,
            subscription.account_id,
        )
        with connection.cursor() as cursor:
            cursor.execute(UPDATE_STATUS_SQL, parameters)

    def replace_plan(self, subscription: Subscription) -> None:
        # Matched by (id, account_id): never by id alone (anti-IDOR tuple).
        parameters = (
            subscription.plan.id,
            subscription.status.value,
            subscription.period.start,
            to_db_period_end(subscription.period),
            subscription.cancel_at_period_end,
            to_db_past_due_since(subscription),
            to_db_last_payment_id(subscription),
            to_db_last_payment_occurred_at(subscription),
            to_db_last_event_occurred_at(subscription),
            subscription.id,
            subscription.account_id,
        )
        with connection.cursor() as cursor:
            cursor.execute(UPDATE_PLAN_SQL, parameters)

    def list_expiry_candidates(
        self,
        now: datetime = NOT_PAST_DUE,
        grace_period_days: int = DEFAULT_GRACE_PERIOD_DAYS,
    ) -> list[AccountId]:
        past_due_cutoff = now - timedelta(days=grace_period_days)
        due_past_due = Q(
            status="PAST_DUE",
            past_due_since__isnull=False,
            past_due_since__lte=past_due_cutoff,
        )
        due_canceled = Q(
            cancel_at_period_end=True,
            current_period_end__isnull=False,
            current_period_end__lte=now,
        )
        due_unpaid = Q(
            status="ACTIVE",
            cancel_at_period_end=False,
            current_period_end__isnull=False,
            current_period_end__lte=now,
        )
        account_ids = (
            SubscriptionModel.objects.exclude(plan_definition__code="BASICO")
            .filter(due_past_due | due_canceled | due_unpaid)
            .values_list("account_id", flat=True)
        )
        return [AccountId(account_id) for account_id in account_ids]

    def list_pending_limits_broadcast(
        self, tier: PlanTier, revision: int, limit: int = DEFAULT_ACCOUNT_BATCH_LIMIT
    ) -> list[AccountId]:
        pending = SubscriptionModel.objects.filter(
            plan_definition__code=tier.value, limits_revision_broadcast__lt=revision
        ).order_by("account_id")
        return [AccountId(value) for value in pending.values_list("account_id", flat=True)[:limit]]

    def claim_limits_broadcast(self, account_id: AccountId, revision: int) -> bool:
        claimed = SubscriptionModel.objects.filter(
            account_id=account_id, limits_revision_broadcast__lt=revision
        ).update(limits_revision_broadcast=revision)
        return claimed == 1

    def list_account_ids_by_tier(
        self,
        tier: PlanTier,
        after_account_id: AccountId = BATCH_START_ACCOUNT_ID,
        limit: int = DEFAULT_ACCOUNT_BATCH_LIMIT,
    ) -> list[AccountId]:
        account_ids = (
            SubscriptionModel.objects.filter(
                plan_definition__code=tier.value,
                account_id__gt=after_account_id,
            )
            .order_by("account_id")
            .values_list("account_id", flat=True)[:limit]
        )
        return [AccountId(account_id) for account_id in account_ids]


def _lookup(queryset: QuerySet[SubscriptionModel], account_id: AccountId) -> SubscriptionLookup:
    row = queryset.select_related("plan_definition").filter(account_id=account_id).first()
    return MissingSubscription(account_id) if row is None else to_subscription(row)
