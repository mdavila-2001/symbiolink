from plans.application.account_plan_mapper import to_account_plan_view
from plans.application.dto.account_plan_view import AccountPlanView
from plans.application.dto.get_account_plan_query import GetAccountPlanQuery
from plans.domain.exceptions import SubscriptionNotReadyException
from plans.domain.models.subscription import MissingSubscription, Subscription
from plans.domain.ports.plan_definition_repository import (
    PlanDefinitionRepository,
    StrategyDefaultPlanDefinitionRepository,
)
from plans.domain.ports.subscription_repository import SubscriptionRepository
from plans.domain.strategies.plan_strategy_registry import PlanStrategyRegistry

DEFAULT_LIMITS_REPOSITORY = StrategyDefaultPlanDefinitionRepository()


class GetAccountPlanUseCase:
    """Read model of the caller's plan; merges strategy flags with persisted tier limits."""

    def __init__(
        self,
        subscriptions: SubscriptionRepository,
        strategies: PlanStrategyRegistry,
        plan_definitions: PlanDefinitionRepository = DEFAULT_LIMITS_REPOSITORY,
    ) -> None:
        self._subscriptions = subscriptions
        self._strategies = strategies
        self._plan_definitions = plan_definitions

    def execute(self, query: GetAccountPlanQuery) -> AccountPlanView:
        match self._subscriptions.find_by_account(query.account_id):
            case MissingSubscription(account_id=account_id):
                raise SubscriptionNotReadyException(account_id)
            case Subscription() as subscription:
                return to_account_plan_view(subscription, self._strategies, self._plan_definitions)
