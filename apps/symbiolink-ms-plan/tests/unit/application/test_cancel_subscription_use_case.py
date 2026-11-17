from uuid import uuid4

import pytest

from plans.application.dto.cancel_subscription_command import CancelSubscriptionCommand
from plans.application.use_cases.cancel_subscription_use_case import (
    CancelSubscriptionPorts,
    CancelSubscriptionUseCase,
)
from plans.domain.exceptions import InvalidPlanTransitionException, SubscriptionNotReadyException
from plans.domain.models.identifiers import AccountId
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.subscription import Subscription
from tests.fakes.repositories import (
    BASICO_PLAN,
    PRO_PLAN,
    STARTED_AT,
    InMemorySubscriptionRepository,
    RecordingUnitOfWork,
)


class Harness:
    def __init__(self) -> None:
        self.subscriptions = InMemorySubscriptionRepository()
        self.unit_of_work = RecordingUnitOfWork()
        self.use_case = CancelSubscriptionUseCase(
            CancelSubscriptionPorts(
                subscriptions=self.subscriptions,
                unit_of_work=self.unit_of_work,
            )
        )

    def account_on_pro(self) -> AccountId:
        account = AccountId(uuid4())
        sub = Subscription.provision(account, PRO_PLAN, STARTED_AT).settle_payment(STARTED_AT)
        self.subscriptions.add_if_absent(sub)
        return account

    def account_on_basico(self) -> AccountId:
        account = AccountId(uuid4())
        sub = Subscription.provision(account, BASICO_PLAN, STARTED_AT)
        self.subscriptions.add_if_absent(sub)
        return account

    def subscription_of(self, account: AccountId) -> Subscription:
        found = self.subscriptions.find_by_account(account)
        assert isinstance(found, Subscription)
        return found


def test_given_paid_subscription_when_cancel_then_marks_cancel_at_period_end_and_keeps_tier() -> None:
    harness = Harness()
    account = harness.account_on_pro()

    harness.use_case.execute(CancelSubscriptionCommand(account))

    stored = harness.subscription_of(account)
    assert stored.plan.tier is PlanTier.PRO
    assert stored.cancel_at_period_end is True
    assert stored.period.is_open_ended is False


def test_given_already_canceled_subscription_when_cancel_again_then_idempotent() -> None:
    harness = Harness()
    account = harness.account_on_pro()

    harness.use_case.execute(CancelSubscriptionCommand(account))
    harness.use_case.execute(CancelSubscriptionCommand(account))

    stored = harness.subscription_of(account)
    assert stored.cancel_at_period_end is True
    assert harness.unit_of_work.entered == 2


def test_given_basico_subscription_when_cancel_then_raises_invalid_transition() -> None:
    harness = Harness()
    account = harness.account_on_basico()

    with pytest.raises(InvalidPlanTransitionException):
        harness.use_case.execute(CancelSubscriptionCommand(account))


def test_given_unprovisioned_account_when_cancel_then_raises_not_ready() -> None:
    harness = Harness()

    with pytest.raises(SubscriptionNotReadyException):
        harness.use_case.execute(CancelSubscriptionCommand(AccountId(uuid4())))
