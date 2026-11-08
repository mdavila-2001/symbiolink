from django.http import HttpRequest, HttpResponse, JsonResponse
from django.views import View

from plans.application.dto.get_account_plan_query import GetAccountPlanQuery
from plans.application.use_cases.get_account_plan_use_case import GetAccountPlanUseCase
from plans.container import build_get_account_plan_use_case
from plans.domain.exceptions import SubscriptionNotReadyException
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


class HealthView(View):
    """Liveness only: it must answer even when the database is down."""

    def get(self, request: HttpRequest) -> HttpResponse:
        return JsonResponse({"status": "UP", "service": "ms-plan"})
