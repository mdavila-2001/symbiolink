from plans.application.dto.plan_catalog_item_view import PlanCatalogItemView
from plans.application.entitlements_mapper import to_entitlements_view
from plans.domain.models.plan_definition import PlanDefinition
from plans.domain.ports.plan_definition_repository import PlanDefinitionRepository
from plans.domain.strategies.entitlements_resolver import resolve_effective_entitlements
from plans.domain.strategies.plan_strategy_registry import PlanStrategyRegistry


class ListPlanDefinitionsUseCase:
    """Returns all plan tiers with live persisted limits and strategy capabilities."""

    def __init__(
        self,
        plan_definitions: PlanDefinitionRepository,
        strategies: PlanStrategyRegistry,
    ) -> None:
        self._plan_definitions = plan_definitions
        self._strategies = strategies

    def execute(self) -> tuple[PlanCatalogItemView, ...]:
        plans = self._plan_definitions.list_all()
        return tuple(self._to_item(plan) for plan in plans)

    def _to_item(self, plan: PlanDefinition) -> PlanCatalogItemView:
        rights = resolve_effective_entitlements(
            plan.tier, self._strategies, self._plan_definitions
        )
        entitlements_view = to_entitlements_view(rights)
        return PlanCatalogItemView(
            tier=plan.tier.value,
            name=plan.name,
            price_monthly_usd=float(plan.price),
            currency=plan.currency,
            max_profiles=entitlements_view.max_profiles,
            max_active_links=entitlements_view.max_active_links,
            entitlements=entitlements_view,
            max_custom_templates=entitlements_view.max_custom_templates,
        )
