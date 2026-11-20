from uuid import uuid4

from django.db.models.functions import Now
from django.utils import timezone

from plans.domain.exceptions import PlanDefinitionNotFoundException
from plans.domain.models.identifiers import AccountId
from plans.domain.models.limits_change import LimitsChange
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
from plans.infrastructure.persistence.models import (
    PlanDefinitionModel,
    PlanFeatureModel,
    PlanLimitChangeModel,
)

MAX_PROFILES_CODE = "MAX_PROFILES"
MAX_ACTIVE_LINKS_CODE = "MAX_ACTIVE_LINKS"


class DjangoPlanDefinitionRepository(PlanDefinitionRepository):
    def list_all(self) -> tuple[PlanDefinition, ...]:
        rows = PlanDefinitionModel.objects.order_by("price", "code")
        return tuple(to_plan_definition(row) for row in rows)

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

    def get_limits_revision(self, tier: PlanTier) -> int:
        try:
            return int(PlanDefinitionModel.objects.get(code=tier.value).limits_revision)
        except PlanDefinitionModel.DoesNotExist as exc:
            raise PlanDefinitionNotFoundException(tier) from exc

    def update_limits(
        self, tier: PlanTier, limits: PlanTierLimits, admin_account_id: AccountId
    ) -> LimitsChange:
        try:
            plan_row = PlanDefinitionModel.objects.select_for_update().get(code=tier.value)
        except PlanDefinitionModel.DoesNotExist as exc:
            raise PlanDefinitionNotFoundException(tier) from exc
        previous = _stored_limit_values(plan_row)
        requested = _requested_limit_values(limits)
        plan = to_plan_definition(plan_row)
        if previous == requested:
            return LimitsChange(plan, int(plan_row.limits_revision), changed=False)
        revision = int(plan_row.limits_revision) + 1
        _persist_feature_limit(plan_row, MAX_PROFILES_CODE, requested[0])
        _persist_feature_limit(plan_row, MAX_ACTIVE_LINKS_CODE, requested[1])
        PlanDefinitionModel.objects.filter(id=plan_row.id).update(
            updated_at=Now(), limits_revision=revision
        )
        _record_limit_change(tier, revision, admin_account_id, previous, requested)
        return LimitsChange(plan, revision, changed=True)


def _stored_limit_values(plan_row: PlanDefinitionModel) -> tuple[int | None, int | None]:
    rows = {
        row.code: row.limit_value
        for row in PlanFeatureModel.objects.filter(
            plan_definition=plan_row, code__in=(MAX_PROFILES_CODE, MAX_ACTIVE_LINKS_CODE)
        )
    }
    return rows.get(MAX_PROFILES_CODE), rows.get(MAX_ACTIVE_LINKS_CODE)


def _requested_limit_values(limits: PlanTierLimits) -> tuple[int, int | None]:
    links = None if limits.max_active_links.unlimited else limits.max_active_links.value
    return limits.max_profiles.value, links


def _record_limit_change(
    tier: PlanTier,
    revision: int,
    admin_account_id: AccountId,
    previous: tuple[int | None, int | None],
    requested: tuple[int, int | None],
) -> None:
    PlanLimitChangeModel.objects.create(
        id=uuid4(),
        tier=tier.value,
        revision=revision,
        admin_account_id=admin_account_id,
        previous_max_profiles=previous[0],
        previous_max_active_links=previous[1],
        new_max_profiles=requested[0],
        new_max_active_links=requested[1],
        changed_at=timezone.now(),
    )


def _to_links_quota(limit_value: int | None) -> QuotaLimit:
    return QuotaLimit.unlimited_quota() if limit_value is None else QuotaLimit.of(limit_value)


def _persist_feature_limit(
    plan_row: PlanDefinitionModel, code: str, limit_value: int | None
) -> None:
    PlanFeatureModel.objects.filter(plan_definition=plan_row, code=code).update(
        enabled=True, limit_value=limit_value
    )
