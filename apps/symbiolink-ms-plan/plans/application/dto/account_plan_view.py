from dataclasses import dataclass
from typing import Final

# Wire contract: an unlimited quota is -1 (same as EntitlementsChangedIntegrationEvent).
UNLIMITED_QUOTA_VALUE: Final[int] = -1
# Wire contract: an open-ended period has no end; the serializer renders it as JSON null.
OPEN_ENDED_PERIOD_END: Final[str] = ""
# Wire contract: an account that is not past due has no timestamp; serialized as JSON null.
NO_PAST_DUE_SINCE: Final[str] = ""


@dataclass(frozen=True)
class EntitlementsView:
    max_profiles: int
    max_active_links: int
    premium_templates: bool
    remove_branding: bool
    scheduled_links: bool
    advanced_analytics: bool
    max_custom_templates: int = 0


@dataclass(frozen=True)
class AccountPlanView:
    subscription_id: str
    account_id: str
    tier: str
    name: str
    status: str
    price: float
    currency: str
    current_period_start: str
    current_period_end: str
    entitlements: EntitlementsView
    cancel_at_period_end: bool = False
    past_due_since: str = NO_PAST_DUE_SINCE
