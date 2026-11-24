from plans.domain.models.entitlements import Entitlements
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.plan_tier_limits import PlanTierLimits, StrategyDefaultLimits
from plans.domain.ports.plan_definition_repository import PlanDefinitionRepository
from plans.domain.strategies.plan_strategy_registry import PlanStrategyRegistry


def resolve_effective_entitlements(
    tier: PlanTier,
    strategies: PlanStrategyRegistry,
    plan_definitions: PlanDefinitionRepository,
) -> Entitlements:
    """Combine strategy capability flags with admin-configured quota overrides."""
    base = strategies.resolve(tier).entitlements()
    match plan_definitions.get_limits(tier):
        case PlanTierLimits() as custom:
            return custom.apply_to(base)
        case StrategyDefaultLimits():
            return base
