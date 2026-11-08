from datetime import UTC, datetime

from django.http import HttpRequest, HttpResponse, JsonResponse
from django.views import View

from plans.application.dto.change_plan_command import ChangePlanCommand
from plans.application.dto.get_account_plan_query import GetAccountPlanQuery
from plans.application.use_cases.change_plan_use_case import ChangePlanUseCase
from plans.application.use_cases.get_account_plan_use_case import GetAccountPlanUseCase
from plans.container import build_change_plan_use_case, build_get_account_plan_use_case
from plans.domain.exceptions import InvalidPlanTransitionException, SubscriptionNotReadyException
from plans.domain.models.plan_transition import (
    DOWNGRADE_TO_BASICO,
    UPGRADE_TO_PRO,
    PlanTransition,
)
from plans.interfaces.api.problem_details import (
    ProblemCode,
    subscription_not_ready_response,
    to_problem_response,
)
from plans.interfaces.api.security import (
    AuthenticatedAccount,
    UnauthenticatedAccountException,
    authenticate,
)
from plans.interfaces.api.serializers import serialize_account_plan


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


class UpgradePlanView(PlanChangeView):
    transition = UPGRADE_TO_PRO


class DowngradePlanView(PlanChangeView):
    transition = DOWNGRADE_TO_BASICO


class HealthView(View):
    """Liveness only: it must answer even when the database is down."""

    def get(self, request: HttpRequest) -> HttpResponse:
        return JsonResponse({"status": "UP", "service": "ms-plan"})
