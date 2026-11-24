from dataclasses import dataclass
from datetime import datetime

from plans.domain.models.identifiers import AccountId


@dataclass(frozen=True)
class UpdatePlanLimitsCommand:
    admin_account_id: AccountId
    raw_tier: str
    max_profiles: int
    max_active_links: int
    occurred_at: datetime
    max_custom_templates: int | None = None


@dataclass(frozen=True)
class UpdatedPlanLimitsView:
    tier: str
    name: str
    max_profiles: int
    max_active_links: int
    updated_accounts: int
    outbox_events_queued: int
    max_custom_templates: int = 0
