from dataclasses import dataclass
from typing import Final

# Wire contract: an unlimited quota is -1 (same as EntitlementsChangedIntegrationEvent).
UNLIMITED_QUOTA_VALUE: Final[int] = -1
# Wire contract: an open-ended period has no end; the serializer renders it as JSON null.
OPEN_ENDED_PERIOD_END: Final[str] = ""


@dataclass(frozen=True)
class EntitlementsView:
    max_profiles: int
    max_active_links: int
    premium_templates: bool
    remove_branding: bool
    scheduled_links: bool
    advanced_analytics: bool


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
