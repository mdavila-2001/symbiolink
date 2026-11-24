"""Unmanaged Django models mirroring infra/database/migrations/03_symbiolink_plan_db.sql.

The DDL is owned by the migration script and the runtime role only has DML
privileges, so Django never creates, alters or migrates these tables. Table
names are unqualified: the connection's search_path resolves plan_core and
plan_infra. ``null=True`` stays here, at the persistence boundary; mappers turn
it into domain Special Cases.
"""

from django.db import models

APP_LABEL = "plans"


class PlanDefinitionModel(models.Model):
    id = models.UUIDField(primary_key=True)
    code = models.CharField(max_length=32, unique=True)
    name = models.CharField(max_length=64)
    description = models.CharField(max_length=255, null=True)
    price = models.DecimalField(max_digits=10, decimal_places=2)
    currency = models.CharField(max_length=3)
    is_active = models.BooleanField()
    limits_revision = models.BigIntegerField(default=0)
    created_at = models.DateTimeField()
    updated_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = "plan_definitions"
        app_label = APP_LABEL


class PlanFeatureModel(models.Model):
    id = models.UUIDField(primary_key=True)
    plan_definition = models.ForeignKey(
        PlanDefinitionModel,
        on_delete=models.DO_NOTHING,
        db_column="plan_definition_id",
        related_name="features",
    )
    code = models.CharField(max_length=64)
    enabled = models.BooleanField()
    limit_value = models.IntegerField(null=True)

    class Meta:
        managed = False
        db_table = "plan_features"
        app_label = APP_LABEL


class SubscriptionModel(models.Model):
    id = models.UUIDField(primary_key=True)
    account_id = models.UUIDField(unique=True)
    plan_definition = models.ForeignKey(
        PlanDefinitionModel,
        on_delete=models.DO_NOTHING,
        db_column="plan_definition_id",
        related_name="subscriptions",
    )
    status = models.CharField(max_length=32)
    current_period_start = models.DateTimeField()
    current_period_end = models.DateTimeField(null=True)
    cancel_at_period_end = models.BooleanField(default=False)
    past_due_since = models.DateTimeField(null=True)
    last_payment_id = models.UUIDField(null=True)
    last_payment_occurred_at = models.DateTimeField(null=True)
    last_event_occurred_at = models.DateTimeField(null=True)
    limits_revision_broadcast = models.BigIntegerField(default=0)
    created_at = models.DateTimeField()
    updated_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = "subscriptions"
        app_label = APP_LABEL


class InboxEventModel(models.Model):
    event_id = models.UUIDField(primary_key=True)
    event_type = models.CharField(max_length=128)
    payment_id = models.UUIDField(null=True)
    processed_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = "inbox_events"
        app_label = APP_LABEL


class OutboxMessageModel(models.Model):
    id = models.UUIDField(primary_key=True)
    aggregate_type = models.CharField(max_length=64)
    aggregate_id = models.CharField(max_length=64)
    event_type = models.CharField(max_length=128)
    payload = models.JSONField()
    attempts = models.IntegerField()
    published_at = models.DateTimeField(null=True)
    created_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = "outbox_messages"
        app_label = APP_LABEL


class PlanLimitChangeModel(models.Model):
    id = models.UUIDField(primary_key=True)
    tier = models.CharField(max_length=32)
    revision = models.BigIntegerField()
    admin_account_id = models.UUIDField()
    previous_max_profiles = models.IntegerField(null=True)
    previous_max_active_links = models.IntegerField(null=True)
    previous_max_custom_templates = models.IntegerField(null=True)
    new_max_profiles = models.IntegerField()
    new_max_active_links = models.IntegerField(null=True)
    new_max_custom_templates = models.IntegerField(null=True)
    changed_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = "plan_limit_changes"
        app_label = APP_LABEL
