from uuid import UUID

from plans.application.dto.account_plan_summary_view import AccountPlanSummaryView
from plans.application.dto.list_account_plans_query import ListAccountPlansQuery
from plans.domain.exceptions import InvalidAccountIdentifierException, TooManyAccountIdsException
from plans.domain.models.identifiers import AccountId
from plans.domain.ports.subscription_repository import (
    DEFAULT_ACCOUNT_BATCH_LIMIT,
    SubscriptionRepository,
)


class ListAccountPlansUseCase:
    """Admin read model: tier and status of a page of accounts in one query."""

    def __init__(self, subscriptions: SubscriptionRepository) -> None:
        self._subscriptions = subscriptions

    def execute(self, query: ListAccountPlansQuery) -> list[AccountPlanSummaryView]:
        account_ids = _parse_account_ids(query.raw_account_ids)
        return [
            AccountPlanSummaryView(
                account_id=str(subscription.account_id),
                tier=subscription.plan.tier.value,
                status=subscription.status.value,
            )
            for subscription in self._subscriptions.find_by_accounts(account_ids)
        ]


def _parse_account_ids(raw_ids: tuple[str, ...]) -> list[AccountId]:
    if len(raw_ids) > DEFAULT_ACCOUNT_BATCH_LIMIT:
        raise TooManyAccountIdsException(len(raw_ids), DEFAULT_ACCOUNT_BATCH_LIMIT)
    return [_parse_account_id(raw_id) for raw_id in raw_ids]


def _parse_account_id(raw_id: str) -> AccountId:
    try:
        return AccountId(UUID(raw_id.strip()))
    except ValueError as exc:
        raise InvalidAccountIdentifierException(raw_id) from exc
