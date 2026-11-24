from dataclasses import dataclass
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
    PRESERVE_CUSTOM_TEMPLATES,
    CustomTemplatesOverride,
    PlanTierLimits,
    PreserveCustomTemplatesLimit,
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
MAX_CUSTOM_TEMPLATES_CODE = "MAX_CUSTOM_TEMPLATES"
QUOTA_FEATURE_CODES = (MAX_PROFILES_CODE, MAX_ACTIVE_LINKS_CODE, MAX_CUSTOM_TEMPLATES_CODE)


@dataclass(frozen=True)
class _LimitTuple:
    profiles: int | None
    active_links: int | None
    custom_templates: int | None


@dataclass(frozen=True)
class _AuditChangeParams:
    tier: PlanTier
    revision: int
    admin_account_id: AccountId
    previous: _LimitTuple
    requested: _LimitTuple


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
                plan_definition__code=tier.value, code__in=QUOTA_FEATURE_CODES
            )
        }
        profiles_row = rows.get(MAX_PROFILES_CODE)
        links_row = rows.get(MAX_ACTIVE_LINKS_CODE)
        if profiles_row is None or links_row is None or profiles_row.limit_value is None:
            return DEFAULT_TIER_LIMITS
        return PlanTierLimits(
            max_profiles=QuotaLimit.of(profiles_row.limit_value),
            max_active_links=_to_quota(links_row.limit_value),
            max_custom_templates=_resolve_custom_override(rows.get(MAX_CUSTOM_TEMPLATES_CODE)),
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
        requested = _requested_limit_values(limits, previous.custom_templates)
        plan = to_plan_definition(plan_row)
        if previous == requested:
            return LimitsChange(plan, int(plan_row.limits_revision), changed=False)
        revision = int(plan_row.limits_revision) + 1
        _persist_all_limits(plan_row, limits, requested)
        PlanDefinitionModel.objects.filter(id=plan_row.id).update(
            updated_at=Now(), limits_revision=revision
        )
        _record_limit_change(_AuditChangeParams(tier, revision, admin_account_id, previous, requested))
        return LimitsChange(plan, revision, changed=True)


def _persist_all_limits(
    plan_row: PlanDefinitionModel, limits: PlanTierLimits, requested: _LimitTuple
) -> None:
    _persist_feature_limit(plan_row, MAX_PROFILES_CODE, requested.profiles)
    _persist_feature_limit(plan_row, MAX_ACTIVE_LINKS_CODE, requested.active_links)
    if not isinstance(limits.max_custom_templates, PreserveCustomTemplatesLimit):
        _persist_feature_limit(plan_row, MAX_CUSTOM_TEMPLATES_CODE, requested.custom_templates)


def _stored_limit_values(plan_row: PlanDefinitionModel) -> _LimitTuple:
    rows = {
        row.code: row.limit_value
        for row in PlanFeatureModel.objects.filter(
            plan_definition=plan_row, code__in=QUOTA_FEATURE_CODES
        )
    }
    return _LimitTuple(
        profiles=rows.get(MAX_PROFILES_CODE),
        active_links=rows.get(MAX_ACTIVE_LINKS_CODE),
        custom_templates=rows.get(MAX_CUSTOM_TEMPLATES_CODE),
    )


def _requested_limit_values(
    limits: PlanTierLimits, current_custom_templates: int | None
) -> _LimitTuple:
    links = None if limits.max_active_links.unlimited else limits.max_active_links.value
    if isinstance(limits.max_custom_templates, PreserveCustomTemplatesLimit):
        custom = current_custom_templates
    elif limits.max_custom_templates.unlimited:
        custom = None
    else:
        custom = limits.max_custom_templates.value
    return _LimitTuple(profiles=limits.max_profiles.value, active_links=links, custom_templates=custom)


def _record_limit_change(params: _AuditChangeParams) -> None:
    PlanLimitChangeModel.objects.create(
        id=uuid4(),
        tier=params.tier.value,
        revision=params.revision,
        admin_account_id=params.admin_account_id,
        previous_max_profiles=params.previous.profiles,
        previous_max_active_links=params.previous.active_links,
        previous_max_custom_templates=params.previous.custom_templates,
        new_max_profiles=params.requested.profiles or 1,
        new_max_active_links=params.requested.active_links,
        new_max_custom_templates=params.requested.custom_templates,
        changed_at=timezone.now(),
    )


def _to_quota(limit_value: int | None) -> QuotaLimit:
    return QuotaLimit.unlimited_quota() if limit_value is None else QuotaLimit.of(limit_value)


def _resolve_custom_override(row: PlanFeatureModel | None) -> CustomTemplatesOverride:
    if row is None:
        return PRESERVE_CUSTOM_TEMPLATES
    return _to_quota(row.limit_value)


def _persist_feature_limit(
    plan_row: PlanDefinitionModel, code: str, limit_value: int | None
) -> None:
    enabled = limit_value is None or limit_value > 0
    updated = PlanFeatureModel.objects.filter(plan_definition=plan_row, code=code).update(
        enabled=enabled, limit_value=limit_value
    )
    if updated == 0:
        PlanFeatureModel.objects.create(
            id=uuid4(), plan_definition=plan_row, code=code, enabled=enabled, limit_value=limit_value
        )
