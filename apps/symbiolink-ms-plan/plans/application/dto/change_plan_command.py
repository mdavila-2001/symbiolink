from dataclasses import dataclass
from datetime import datetime

from plans.domain.models.identifiers import AccountId
from plans.domain.models.plan_transition import PlanTransition


@dataclass(frozen=True)
class ChangePlanCommand:
    account_id: AccountId
    transition: PlanTransition
    occurred_at: datetime
