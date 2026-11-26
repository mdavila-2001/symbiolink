from dataclasses import dataclass


@dataclass(frozen=True)
class AccountPlanSummaryView:
    account_id: str
    tier: str
    status: str
