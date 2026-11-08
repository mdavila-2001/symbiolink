from plans.domain.exceptions import PlanDefinitionNotFoundException
from plans.domain.models.plan_definition import PlanDefinition
from plans.domain.models.plan_tier import PlanTier
from plans.domain.ports.plan_definition_repository import PlanDefinitionRepository
from plans.infrastructure.persistence.mappers import to_plan_definition
from plans.infrastructure.persistence.models import PlanDefinitionModel


class DjangoPlanDefinitionRepository(PlanDefinitionRepository):
    def get_by_tier(self, tier: PlanTier) -> PlanDefinition:
        try:
            return to_plan_definition(PlanDefinitionModel.objects.get(code=tier.value))
        except PlanDefinitionModel.DoesNotExist as exc:
            raise PlanDefinitionNotFoundException(tier) from exc
