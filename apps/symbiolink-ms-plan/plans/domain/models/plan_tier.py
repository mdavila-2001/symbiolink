from enum import StrEnum


class PlanTier(StrEnum):
    """Mirrors the ck_plan_code constraint of plan_core.plan_definitions."""

    BASICO = "BASICO"
    PRO = "PRO"
    ENTERPRISE = "ENTERPRISE"
