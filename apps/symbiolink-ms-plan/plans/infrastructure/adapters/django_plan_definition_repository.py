from django.db.models.functions import Now

from plans.domain.exceptions import PlanDefinitionNotFoundException
from plans.domain.models.plan_definition import PlanDefinition
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.plan_tier_limits import (
    DEFAULT_TIER_LIMITS,
    PlanTierLimits,
    TierLimitsResult,
)
from plans.domain.models.quota_limit import QuotaLimit
from plans.domain.ports.plan_definition_repository import PlanDefinitionRepository
from plans.infrastructure.persistence.mappers import to_plan_definition
from plans.infrastructure.persistence.models import PlanDefinitionModel, PlanFeatureModel

MAX_PROFILES_CODE = "MAX_PROFILES"
MAX_ACTIVE_LINKS_CODE = "MAX_ACTIVE_LINKS"


class DjangoPlanDefinitionRepository(PlanDefinitionRepository):
    def get_by_tier(self, tier: PlanTier) -> PlanDefinition:
        try:
            return to_plan_definition(PlanDefinitionModel.objects.get(code=tier.value))
        except PlanDefinitionModel.DoesNotExist as exc:
            raise PlanDefinitionNotFoundException(tier) from exc

    def get_limits(self, tier: PlanTier) -> TierLimitsResult:
        rows = {
            row.code: row
            for row in PlanFeatureModel.objects.filter(
                plan_definition__code=tier.value,
                code__in=(MAX_PROFILES_CODE, MAX_ACTIVE_LINKS_CODE),
            )
        }
        profiles_row = rows.get(MAX_PROFILES_CODE)
        links_row = rows.get(MAX_ACTIVE_LINKS_CODE)
        if profiles_row is None or links_row is None or profiles_row.limit_value is None:
            return DEFAULT_TIER_LIMITS
        return PlanTierLimits(
            max_profiles=QuotaLimit.of(profiles_row.limit_value),
            max_active_links=_to_links_quota(links_row.limit_value),
        )

    def update_limits(self, tier: PlanTier, limits: PlanTierLimits) -> PlanDefinition:
        try:
            plan_row = PlanDefinitionModel.objects.select_for_update().get(code=tier.value)
        except PlanDefinitionModel.DoesNotExist as exc:
            raise PlanDefinitionNotFoundException(tier) from exc
        _persist_feature_limit(plan_row, MAX_PROFILES_CODE, limits.max_profiles.value)
        links_db = None if limits.max_active_links.unlimited else limits.max_active_links.value
        _persist_feature_limit(plan_row, MAX_ACTIVE_LINKS_CODE, links_db)
        PlanDefinitionModel.objects.filter(id=plan_row.id).update(updated_at=Now())
        return to_plan_definition(plan_row)


def _to_links_quota(limit_value: int | None) -> QuotaLimit:
    return QuotaLimit.unlimited_quota() if limit_value is None else QuotaLimit.of(limit_value)


def _persist_feature_limit(
    plan_row: PlanDefinitionModel, code: str, limit_value: int | None
) -> None:
    PlanFeatureModel.objects.filter(plan_definition=plan_row, code=code).update(
        enabled=True, limit_value=limit_value
    )
