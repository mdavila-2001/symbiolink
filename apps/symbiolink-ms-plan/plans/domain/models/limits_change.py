from dataclasses import dataclass

from plans.domain.models.plan_definition import PlanDefinition


@dataclass(frozen=True)
class LimitsChange:
    """Outcome of an admin quota update: the plan, its new revision and whether anything changed."""

    plan: PlanDefinition
    revision: int
    changed: bool
