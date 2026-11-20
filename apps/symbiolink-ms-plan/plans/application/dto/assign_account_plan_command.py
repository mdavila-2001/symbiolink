from dataclasses import dataclass
from datetime import datetime

from plans.domain.models.identifiers import AccountId


@dataclass(frozen=True)
class AssignAccountPlanCommand:
    admin_account_id: AccountId
    raw_target_account_id: str
    raw_tier: str
    occurred_at: datetime
