import json
from datetime import UTC, datetime

from django.http import HttpRequest, HttpResponse, JsonResponse
from django.views import View

from plans.application.dto.assign_account_plan_command import AssignAccountPlanCommand
from plans.application.dto.cancel_subscription_command import CancelSubscriptionCommand
from plans.application.dto.change_plan_command import ChangePlanCommand
from plans.application.dto.get_account_plan_query import GetAccountPlanQuery
from plans.application.dto.list_account_plans_query import ListAccountPlansQuery
from plans.application.dto.update_plan_limits_command import UpdatePlanLimitsCommand
from plans.application.use_cases.assign_account_plan_use_case import AssignAccountPlanUseCase
from plans.application.use_cases.cancel_subscription_use_case import CancelSubscriptionUseCase
from plans.application.use_cases.change_plan_use_case import ChangePlanUseCase
from plans.application.use_cases.get_account_plan_use_case import GetAccountPlanUseCase
from plans.application.use_cases.list_account_plans_use_case import ListAccountPlansUseCase
from plans.application.use_cases.list_plan_definitions_use_case import ListPlanDefinitionsUseCase
from plans.application.use_cases.update_plan_limits_use_case import UpdatePlanLimitsUseCase
from plans.container import (
    build_assign_account_plan_use_case,
    build_cancel_subscription_use_case,
    build_change_plan_use_case,
    build_get_account_plan_use_case,
    build_list_account_plans_use_case,
    build_list_plan_definitions_use_case,
    build_update_plan_limits_use_case,
)
from plans.domain.exceptions import (
    InvalidAccountIdentifierException,
    InvalidPlanTransitionException,
    InvalidQuotaLimitException,
    PlanDefinitionNotFoundException,
    SubscriptionNotReadyException,
    TooManyAccountIdsException,
    UnknownPlanTierException,
)
from plans.domain.models.plan_transition import (
    DOWNGRADE_TO_BASICO,
    PlanTransition,
)
from plans.interfaces.api.problem_details import (
    DIRECT_UPGRADE_DISABLED_DETAIL,
    ProblemCode,
    subscription_not_ready_response,
    to_problem_response,
)
from plans.interfaces.api.security import (
    AuthenticatedAccount,
    ForbiddenRoleException,
    UnauthenticatedAccountException,
    authenticate,
    authenticate_admin,
)
from plans.interfaces.api.serializers import (
    serialize_account_plan,
    serialize_account_plan_summaries,
    serialize_plan_catalog,
    serialize_updated_plan_limits,
)


class PlanMeView(View):
    # A class attribute (not __init__) because View.as_view(**kwargs) only accepts
    # keys that already exist on the class; tests override it with as_view(use_case=...).
    use_case: GetAccountPlanUseCase = build_get_account_plan_use_case()

    def get(self, request: HttpRequest) -> HttpResponse:
        try:
            account = authenticate(request)
        except UnauthenticatedAccountException as exc:
            return to_problem_response(ProblemCode.UNAUTHENTICATED, str(exc), request.path)
        return self._respond(request, account)

    def _respond(self, request: HttpRequest, account: AuthenticatedAccount) -> HttpResponse:
        try:
            view = self.use_case.execute(GetAccountPlanQuery(account.account_id))
        except SubscriptionNotReadyException as exc:
            return subscription_not_ready_response(str(exc), request.path)
        return JsonResponse(serialize_account_plan(view))


class PlanChangeView(View):
    """POST-only base for the two plan changes; subclasses only pick the transition.

    The body is ignored on purpose: the account comes from the Gateway header and
    the target plan from the endpoint, so a client cannot choose anyone else's plan.
    """

    transition: PlanTransition
    change_use_case: ChangePlanUseCase = build_change_plan_use_case()
    plan_use_case: GetAccountPlanUseCase = build_get_account_plan_use_case()

    def post(self, request: HttpRequest) -> HttpResponse:
        try:
            account = authenticate(request)
        except UnauthenticatedAccountException as exc:
            return to_problem_response(ProblemCode.UNAUTHENTICATED, str(exc), request.path)
        return self._change(request, account)

    def _change(self, request: HttpRequest, account: AuthenticatedAccount) -> HttpResponse:
        command = ChangePlanCommand(account.account_id, self.transition, datetime.now(UTC))
        try:
            self.change_use_case.execute(command)
        except SubscriptionNotReadyException as exc:
            return subscription_not_ready_response(str(exc), request.path)
        except InvalidPlanTransitionException as exc:
            return to_problem_response(ProblemCode.INVALID_PLAN_TRANSITION, str(exc), request.path)
        view = self.plan_use_case.execute(GetAccountPlanQuery(account.account_id))
        return JsonResponse(serialize_account_plan(view))


class UpgradePlanView(View):
    """Retired client upgrade endpoint (ADR-016 §8): upgrades only happen via ms-payment."""

    def post(self, request: HttpRequest) -> HttpResponse:
        try:
            authenticate(request)
        except UnauthenticatedAccountException as exc:
            return to_problem_response(ProblemCode.UNAUTHENTICATED, str(exc), request.path)
        return to_problem_response(
            ProblemCode.DIRECT_UPGRADE_DISABLED, DIRECT_UPGRADE_DISABLED_DETAIL, request.path
        )


class DowngradePlanView(PlanChangeView):
    transition = DOWNGRADE_TO_BASICO


class CancelPlanView(View):
    """POST /api/v1/plans/cancel: marks cancel_at_period_end without immediate downgrade."""

    cancel_use_case: CancelSubscriptionUseCase = build_cancel_subscription_use_case()
    plan_use_case: GetAccountPlanUseCase = build_get_account_plan_use_case()

    def post(self, request: HttpRequest) -> HttpResponse:
        try:
            account = authenticate(request)
        except UnauthenticatedAccountException as exc:
            return to_problem_response(ProblemCode.UNAUTHENTICATED, str(exc), request.path)
        return self._cancel(request, account)

    def _cancel(self, request: HttpRequest, account: AuthenticatedAccount) -> HttpResponse:
        try:
            self.cancel_use_case.execute(CancelSubscriptionCommand(account.account_id))
        except SubscriptionNotReadyException as exc:
            return subscription_not_ready_response(str(exc), request.path)
        except InvalidPlanTransitionException as exc:
            return to_problem_response(ProblemCode.INVALID_PLAN_TRANSITION, str(exc), request.path)
        view = self.plan_use_case.execute(GetAccountPlanQuery(account.account_id))
        return JsonResponse(serialize_account_plan(view))


class AdminPlanLimitsView(View):
    """PATCH /api/v1/admin/plans/:tier/limits: ROLE_ADMIN updates tier quotas."""

    use_case: UpdatePlanLimitsUseCase = build_update_plan_limits_use_case()

    def patch(self, request: HttpRequest, tier: str) -> HttpResponse:
        try:
            account = authenticate_admin(request)
            max_profiles, max_active_links, max_custom_templates = _parse_limits_body(request.body)
        except UnauthenticatedAccountException as exc:
            return to_problem_response(ProblemCode.UNAUTHENTICATED, str(exc), request.path)
        except ForbiddenRoleException as exc:
            return to_problem_response(ProblemCode.FORBIDDEN, str(exc), request.path)
        except _InvalidLimitsPayloadError as exc:
            return to_problem_response(ProblemCode.VALIDATION_ERROR, str(exc), request.path)
        return self._apply(request, account, (tier, max_profiles, max_active_links, max_custom_templates))

    def _apply(
        self,
        request: HttpRequest,
        account: AuthenticatedAccount,
        params: tuple[str, int, int, int | None],
    ) -> HttpResponse:
        tier, max_profiles, max_active_links, max_custom_templates = params
        command = UpdatePlanLimitsCommand(
            account.account_id, tier, max_profiles, max_active_links, datetime.now(UTC), max_custom_templates
        )
        try:
            view = self.use_case.execute(command)
        except (UnknownPlanTierException, PlanDefinitionNotFoundException) as exc:
            return to_problem_response(ProblemCode.NOT_FOUND, str(exc), request.path)
        except InvalidQuotaLimitException as exc:
            return to_problem_response(ProblemCode.VALIDATION_ERROR, str(exc), request.path)
        return JsonResponse(serialize_updated_plan_limits(view))


class PlanCatalogView(View):
    """GET /api/v1/plans: authenticated catalog of live plan tiers and limits."""

    use_case: ListPlanDefinitionsUseCase = build_list_plan_definitions_use_case()

    def get(self, request: HttpRequest) -> HttpResponse:
        try:
            authenticate(request)
        except UnauthenticatedAccountException as exc:
            return to_problem_response(ProblemCode.UNAUTHENTICATED, str(exc), request.path)
        return JsonResponse(serialize_plan_catalog(self.use_case.execute()))


class AdminListAccountPlansView(View):
    """GET /api/v1/admin/plans/accounts?ids=a,b: ROLE_ADMIN reads tier and status of many accounts."""

    use_case: ListAccountPlansUseCase = build_list_account_plans_use_case()

    def get(self, request: HttpRequest) -> HttpResponse:
        try:
            authenticate_admin(request)
        except UnauthenticatedAccountException as exc:
            return to_problem_response(ProblemCode.UNAUTHENTICATED, str(exc), request.path)
        except ForbiddenRoleException as exc:
            return to_problem_response(ProblemCode.FORBIDDEN, str(exc), request.path)
        raw_ids = tuple(part for part in request.GET.get("ids", "").split(",") if part.strip())
        try:
            views = self.use_case.execute(ListAccountPlansQuery(raw_ids))
        except (InvalidAccountIdentifierException, TooManyAccountIdsException) as exc:
            return to_problem_response(ProblemCode.VALIDATION_ERROR, str(exc), request.path)
        return JsonResponse(serialize_account_plan_summaries(views))


class AdminAssignAccountPlanView(View):
    """PATCH /api/v1/admin/plans/accounts/:account_id: ROLE_ADMIN assigns user tier."""

    use_case: AssignAccountPlanUseCase = build_assign_account_plan_use_case()

    def patch(self, request: HttpRequest, account_id: str) -> HttpResponse:
        try:
            admin = authenticate_admin(request)
            tier = _parse_assign_plan_body(request.body)
        except UnauthenticatedAccountException as exc:
            return to_problem_response(ProblemCode.UNAUTHENTICATED, str(exc), request.path)
        except ForbiddenRoleException as exc:
            return to_problem_response(ProblemCode.FORBIDDEN, str(exc), request.path)
        except _InvalidLimitsPayloadError as exc:
            return to_problem_response(ProblemCode.VALIDATION_ERROR, str(exc), request.path)
        return self._apply(request, admin, (account_id, tier))

    def _apply(
        self, request: HttpRequest, admin: AuthenticatedAccount, params: tuple[str, str]
    ) -> HttpResponse:
        target_account_id, raw_tier = params
        command = AssignAccountPlanCommand(admin.account_id, target_account_id, raw_tier, datetime.now(UTC))
        try:
            view = self.use_case.execute(command)
        except (InvalidAccountIdentifierException, UnknownPlanTierException) as exc:
            return to_problem_response(ProblemCode.VALIDATION_ERROR, str(exc), request.path)
        except PlanDefinitionNotFoundException as exc:
            return to_problem_response(ProblemCode.NOT_FOUND, str(exc), request.path)
        return JsonResponse(serialize_account_plan(view))


def _parse_assign_plan_body(raw_body: bytes) -> str:
    data = _parse_json_object(raw_body)
    tier = data.get("tier")
    if not isinstance(tier, str) or not tier.strip():
        raise _InvalidLimitsPayloadError("Field 'tier' must be a non-empty string.")
    return tier


class _InvalidLimitsPayloadError(ValueError):
    """Raised when the JSON body of admin endpoints fails structural checks."""


def _parse_json_object(raw_body: bytes) -> dict[str, object]:
    try:
        data = json.loads(raw_body.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise _InvalidLimitsPayloadError("Request body must be valid JSON.") from exc
    if not isinstance(data, dict):
        raise _InvalidLimitsPayloadError("Request body must be a JSON object.")
    return data


def _parse_limits_body(raw_body: bytes) -> tuple[int, int, int | None]:
    data = _parse_json_object(raw_body)
    custom = (
        _require_strict_int(data, "maxCustomTemplates")
        if "maxCustomTemplates" in data
        else None
    )
    return (
        _require_strict_int(data, "maxProfiles"),
        _require_strict_int(data, "maxActiveLinks"),
        custom,
    )


def _require_strict_int(data: dict[str, object], field: str) -> int:
    value = data.get(field)
    if isinstance(value, bool) or not isinstance(value, int):
        raise _InvalidLimitsPayloadError(f"Field '{field}' must be an integer.")
    return value


class HealthView(View):
    """Liveness only: it must answer even when the database is down."""

    def get(self, request: HttpRequest) -> HttpResponse:
        return JsonResponse({"status": "UP", "service": "ms-plan"})
