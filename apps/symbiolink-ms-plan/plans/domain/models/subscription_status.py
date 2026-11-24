from enum import StrEnum


class SubscriptionStatus(StrEnum):
    """Mirrors the ck_subscriptions_status constraint of plan_core.subscriptions."""

    ACTIVE = "ACTIVE"
    PAST_DUE = "PAST_DUE"
    CANCELED = "CANCELED"
    EXPIRED = "EXPIRED"
