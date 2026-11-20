from datetime import UTC, datetime
from uuid import uuid4

import pytest

from plans.application.dto.account_plan_view import (
    OPEN_ENDED_PERIOD_END,
    UNLIMITED_QUOTA_VALUE,
)
from plans.application.dto.get_account_plan_query import GetAccountPlanQuery
from plans.application.use_cases.get_account_plan_use_case import GetAccountPlanUseCase
from plans.domain.exceptions import SubscriptionNotReadyException
from plans.domain.models.identifiers import AccountId
from plans.domain.models.subscription import Subscription
from plans.domain.strategies.plan_strategy_registry import PlanStrategyRegistry
from tests.fakes.repositories import (
    BASICO_PLAN,
    PRO_PLAN,
    STARTED_AT,
    InMemorySubscriptionRepository,
)

BASIC_PRICE = 0.0
PRO_PRICE = 9.99


def build(plan_subscription: Subscription | None = None) -> GetAccountPlanUseCase:
    repository = InMemorySubscriptionRepository()
    if plan_subscription is not None:
        repository.add_if_absent(plan_subscription)
    return GetAccountPlanUseCase(repository, PlanStrategyRegistry.with_defaults())


def test_given_basic_subscription_when_execute_then_view_carries_plan_and_basic_rights() -> None:
    account = AccountId(uuid4())
    subscription = Subscription.provision(account, BASICO_PLAN, STARTED_AT)

    view = build(subscription).execute(GetAccountPlanQuery(account))

    assert (view.tier, view.name, view.status) == ("BASICO", "Plan Básico", "ACTIVE")
    assert (view.price, view.currency) == (BASIC_PRICE, "USD")
    assert view.subscription_id == str(subscription.id)
    assert view.account_id == str(account)
    assert view.current_period_start == "2026-11-01T12:00:00Z"
    assert view.entitlements.max_profiles == 1
    assert view.entitlements.max_active_links == 5
    assert view.entitlements.premium_templates is False


def test_given_pro_subscription_when_execute_then_unlimited_links_use_minus_one() -> None:
    account = AccountId(uuid4())
    subscription = Subscription.provision(account, PRO_PLAN, STARTED_AT)

    view = build(subscription).execute(GetAccountPlanQuery(account))

    assert view.price == PRO_PRICE
    assert view.entitlements.max_profiles == 10
    assert view.entitlements.max_active_links == UNLIMITED_QUOTA_VALUE
    assert view.entitlements.advanced_analytics is True


def test_given_open_ended_period_when_execute_then_period_end_is_the_sentinel() -> None:
    account = AccountId(uuid4())
    subscription = Subscription.provision(account, BASICO_PLAN, STARTED_AT)

    view = build(subscription).execute(GetAccountPlanQuery(account))

    assert view.current_period_end == OPEN_ENDED_PERIOD_END
    assert view.cancel_at_period_end is False
    assert view.past_due_since == ""


def test_given_past_due_and_cancel_marked_when_execute_then_view_carries_lifecycle_fields() -> None:
    account = AccountId(uuid4())
    subscription = (
        Subscription.provision(account, PRO_PLAN, STARTED_AT)
        .settle_payment(STARTED_AT)
        .fail_payment(datetime(2026, 12, 2, 9, 0, tzinfo=UTC))
        .mark_cancel_at_period_end()
    )

    view = build(subscription).execute(GetAccountPlanQuery(account))

    assert view.status == "PAST_DUE"
    assert view.cancel_at_period_end is True
    assert view.past_due_since == "2026-12-01T12:00:00Z"
    assert view.current_period_end == "2026-12-01T12:00:00Z"


def test_given_no_subscription_when_execute_then_raises_subscription_not_ready() -> None:
    account = AccountId(uuid4())

    with pytest.raises(SubscriptionNotReadyException) as raised:
        build().execute(GetAccountPlanQuery(account))

    assert raised.value.account_id == account
