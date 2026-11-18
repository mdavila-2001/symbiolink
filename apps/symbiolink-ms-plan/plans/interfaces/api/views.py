import json
from datetime import UTC, datetime

from django.http import HttpRequest, HttpResponse, JsonResponse
from django.views import View

from plans.application.dto.cancel_subscription_command import CancelSubscriptionCommand
from plans.application.dto.change_plan_command import ChangePlanCommand
from plans.application.dto.get_account_plan_query import GetAccountPlanQuery
from plans.application.dto.update_plan_limits_command import UpdatePlanLimitsCommand
from plans.application.use_cases.cancel_subscription_use_case import CancelSubscriptionUseCase
from plans.application.use_cases.change_plan_use_case import ChangePlanUseCase
from plans.application.use_cases.get_account_plan_use_case import GetAccountPlanUseCase
from plans.application.use_cases.update_plan_limits_use_case import UpdatePlanLimitsUseCase
from plans.container import (
    build_cancel_subscription_use_case,
    build_change_plan_use_case,
    build_get_account_plan_use_case,
    build_update_plan_limits_use_case,
)
from plans.domain.exceptions import (
    InvalidPlanTransitionException,
    InvalidQuotaLimitException,
    PlanDefinitionNotFoundException,
    SubscriptionNotReadyException,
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
            max_profiles, max_active_links = _parse_limits_body(request.body)
        except UnauthenticatedAccountException as exc:
            return to_problem_response(ProblemCode.UNAUTHENTICATED, str(exc), request.path)
        except ForbiddenRoleException as exc:
            return to_problem_response(ProblemCode.FORBIDDEN, str(exc), request.path)
        except _InvalidLimitsPayloadError as exc:
            return to_problem_response(ProblemCode.VALIDATION_ERROR, str(exc), request.path)
        return self._apply(request, account, (tier, max_profiles, max_active_links))

    def _apply(
        self,
        request: HttpRequest,
        account: AuthenticatedAccount,
        params: tuple[str, int, int],
    ) -> HttpResponse:
        tier, max_profiles, max_active_links = params
        command = UpdatePlanLimitsCommand(
            account.account_id, tier, max_profiles, max_active_links, datetime.now(UTC)
        )
        try:
            view = self.use_case.execute(command)
        except (UnknownPlanTierException, PlanDefinitionNotFoundException) as exc:
            return to_problem_response(ProblemCode.NOT_FOUND, str(exc), request.path)
        except InvalidQuotaLimitException as exc:
            return to_problem_response(ProblemCode.VALIDATION_ERROR, str(exc), request.path)
        return JsonResponse(serialize_updated_plan_limits(view))


class _InvalidLimitsPayloadError(ValueError):
    """Raised when the JSON body of AdminPlanLimitsView fails structural checks."""


def _parse_limits_body(raw_body: bytes) -> tuple[int, int]:
    try:
        data = json.loads(raw_body.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise _InvalidLimitsPayloadError("Request body must be valid JSON.") from exc
    if not isinstance(data, dict):
        raise _InvalidLimitsPayloadError("Request body must be a JSON object.")
    return _require_strict_int(data, "maxProfiles"), _require_strict_int(
        data, "maxActiveLinks"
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
