from uuid import uuid4

import pytest

from plans.application.dto.list_account_plans_query import ListAccountPlansQuery
from plans.application.use_cases.list_account_plans_use_case import ListAccountPlansUseCase
from plans.domain.exceptions import InvalidAccountIdentifierException, TooManyAccountIdsException
from plans.domain.models.identifiers import AccountId
from plans.domain.models.subscription import Subscription
from plans.domain.ports.subscription_repository import DEFAULT_ACCOUNT_BATCH_LIMIT
from tests.fakes.repositories import BASICO_PLAN, PRO_PLAN, STARTED_AT, InMemorySubscriptionRepository


def build(*subscriptions: Subscription) -> ListAccountPlansUseCase:
    repository = InMemorySubscriptionRepository()
    for subscription in subscriptions:
        repository.add_if_absent(subscription)
    return ListAccountPlansUseCase(repository)


def test_given_accounts_with_and_without_subscription_when_list_then_only_existing_are_returned() -> None:
    pro_account = AccountId(uuid4())
    basic_account = AccountId(uuid4())
    missing_account = AccountId(uuid4())
    use_case = build(
        Subscription.provision(pro_account, PRO_PLAN, STARTED_AT),
        Subscription.provision(basic_account, BASICO_PLAN, STARTED_AT),
    )

    views = use_case.execute(
        ListAccountPlansQuery((str(pro_account), str(missing_account), str(basic_account)))
    )

    assert [(view.account_id, view.tier, view.status) for view in views] == [
        (str(pro_account), "PRO", "ACTIVE"),
        (str(basic_account), "BASICO", "ACTIVE"),
    ]


def test_given_no_ids_when_list_then_empty_result() -> None:
    assert build().execute(ListAccountPlansQuery(())) == []


def test_given_invalid_uuid_when_list_then_invalid_identifier() -> None:
    with pytest.raises(InvalidAccountIdentifierException):
        build().execute(ListAccountPlansQuery(("not-a-uuid",)))


def test_given_more_ids_than_the_batch_limit_when_list_then_too_many() -> None:
    ids = tuple(str(uuid4()) for _ in range(DEFAULT_ACCOUNT_BATCH_LIMIT + 1))
    with pytest.raises(TooManyAccountIdsException):
        build().execute(ListAccountPlansQuery(ids))
