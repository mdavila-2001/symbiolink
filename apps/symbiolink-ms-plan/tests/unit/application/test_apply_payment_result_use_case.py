from dataclasses import replace
from datetime import UTC, datetime
from uuid import uuid4

import pytest

from plans.application.dto.apply_payment_result_command import (
    ApplyPaymentResultCommand,
    PaymentOutcome,
)
from plans.application.use_cases.apply_payment_result_use_case import (
    ApplyPaymentResultUseCase,
    PaymentResultPorts,
)
from plans.application.use_cases.change_plan_use_case import ChangePlanPorts, ChangePlanUseCase
from plans.domain.exceptions import InvalidPlanTransitionException, SubscriptionNotReadyException
from plans.domain.models.identifiers import AccountId, EventId
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.subscription import Subscription
from plans.domain.models.subscription_status import SubscriptionStatus
from tests.fakes.outbox import InMemoryOutboxRepository
from tests.fakes.repositories import (
    BASICO_PLAN,
    ENTERPRISE_PLAN,
    PRO_PLAN,
    STARTED_AT,
    InMemoryPlanDefinitionRepository,
    InMemoryProcessedEventRepository,
    InMemorySubscriptionRepository,
    RecordingUnitOfWork,
)

NOW = datetime(2026, 11, 11, 15, 0, tzinfo=UTC)


class Harness:
    def __init__(self) -> None:
        self.subscriptions = InMemorySubscriptionRepository()
        self.outbox = InMemoryOutboxRepository()
        unit_of_work = RecordingUnitOfWork()
        change_plan = ChangePlanUseCase(
            ChangePlanPorts(
                subscriptions=self.subscriptions,
                plan_definitions=InMemoryPlanDefinitionRepository(
                    BASICO_PLAN, PRO_PLAN, ENTERPRISE_PLAN
                ),
                outbox=self.outbox,
                unit_of_work=unit_of_work,
            )
        )
        self.use_case = ApplyPaymentResultUseCase(
            PaymentResultPorts(
                inbox=InMemoryProcessedEventRepository(),
                subscriptions=self.subscriptions,
                unit_of_work=unit_of_work,
            ),
            change_plan,
        )

    def account_on(self, plan: Subscription, status: SubscriptionStatus | None = None) -> AccountId:
        self.subscriptions.add_if_absent(plan if status is None else replace(plan, status=status))
        return plan.account_id

    def subscription_of(self, account_id: AccountId) -> Subscription:
        stored = self.subscriptions.find_by_account(account_id)
        assert isinstance(stored, Subscription)
        return stored


def subscription(plan_tier: PlanTier = PlanTier.BASICO) -> Subscription:
    plan = {PlanTier.BASICO: BASICO_PLAN, PlanTier.PRO: PRO_PLAN, PlanTier.ENTERPRISE: ENTERPRISE_PLAN}[
        plan_tier
    ]
    return Subscription.provision(AccountId(uuid4()), plan, STARTED_AT)


def command(
    account_id: AccountId,
    outcome: PaymentOutcome,
    plan: PlanTier = PlanTier.PRO,
    event_id: EventId | None = None,
) -> ApplyPaymentResultCommand:
    return ApplyPaymentResultCommand(
        event_id=event_id or EventId(uuid4()),
        event_type="payment.succeeded" if outcome is PaymentOutcome.SUCCEEDED else "payment.failed",
        account_id=account_id,
        outcome=outcome,
        plan=plan,
        occurred_at=NOW,
    )


def test_given_basico_when_pro_payment_succeeds_then_pro_and_entitlements_event() -> None:
    harness = Harness()
    account = harness.account_on(subscription())

    harness.use_case.execute(command(account, PaymentOutcome.SUCCEEDED, PlanTier.PRO))

    assert harness.subscription_of(account).plan.tier is PlanTier.PRO
    assert len(harness.outbox.messages) == 1


def test_given_pro_when_enterprise_payment_succeeds_then_enterprise() -> None:
    harness = Harness()
    account = harness.account_on(subscription(PlanTier.PRO))

    harness.use_case.execute(command(account, PaymentOutcome.SUCCEEDED, PlanTier.ENTERPRISE))

    assert harness.subscription_of(account).plan.tier is PlanTier.ENTERPRISE


def test_given_past_due_pro_when_pro_payment_succeeds_then_active_without_new_plan_event() -> None:
    harness = Harness()
    account = harness.account_on(subscription(PlanTier.PRO), SubscriptionStatus.PAST_DUE)

    harness.use_case.execute(command(account, PaymentOutcome.SUCCEEDED, PlanTier.PRO))

    assert harness.subscription_of(account).status is SubscriptionStatus.ACTIVE
    assert harness.outbox.messages == []


def test_given_past_due_basico_when_pro_payment_succeeds_then_pro_and_active() -> None:
    harness = Harness()
    account = harness.account_on(subscription(), SubscriptionStatus.PAST_DUE)

    harness.use_case.execute(command(account, PaymentOutcome.SUCCEEDED, PlanTier.PRO))

    stored = harness.subscription_of(account)
    assert (stored.plan.tier, stored.status) == (PlanTier.PRO, SubscriptionStatus.ACTIVE)


def test_given_active_pro_when_payment_fails_then_past_due_and_plan_kept() -> None:
    harness = Harness()
    account = harness.account_on(subscription(PlanTier.PRO))

    harness.use_case.execute(command(account, PaymentOutcome.FAILED, PlanTier.PRO))

    stored = harness.subscription_of(account)
    assert (stored.plan.tier, stored.status) == (PlanTier.PRO, SubscriptionStatus.PAST_DUE)
    assert harness.outbox.messages == []


def test_given_free_basico_when_first_payment_fails_then_account_stays_active() -> None:
    harness = Harness()
    account = harness.account_on(subscription())

    harness.use_case.execute(command(account, PaymentOutcome.FAILED, PlanTier.PRO))

    assert harness.subscription_of(account).status is SubscriptionStatus.ACTIVE


@pytest.mark.parametrize("status", [SubscriptionStatus.CANCELED, SubscriptionStatus.EXPIRED])
def test_given_closed_subscription_when_payment_fails_then_status_is_not_changed(
    status: SubscriptionStatus,
) -> None:
    harness = Harness()
    account = harness.account_on(subscription(PlanTier.PRO), status)

    harness.use_case.execute(command(account, PaymentOutcome.FAILED, PlanTier.PRO))

    assert harness.subscription_of(account).status is status


def test_given_same_event_twice_when_execute_then_applied_once() -> None:
    harness = Harness()
    account = harness.account_on(subscription())
    repeated = command(account, PaymentOutcome.SUCCEEDED, PlanTier.PRO)

    harness.use_case.execute(repeated)
    harness.use_case.execute(repeated)

    assert len(harness.outbox.messages) == 1


def test_given_unknown_account_when_execute_then_not_ready() -> None:
    harness = Harness()

    with pytest.raises(SubscriptionNotReadyException):
        harness.use_case.execute(command(AccountId(uuid4()), PaymentOutcome.SUCCEEDED))


def test_given_enterprise_when_pro_payment_succeeds_then_invalid_transition() -> None:
    harness = Harness()
    account = harness.account_on(subscription(PlanTier.ENTERPRISE))

    with pytest.raises(InvalidPlanTransitionException):
        harness.use_case.execute(command(account, PaymentOutcome.SUCCEEDED, PlanTier.PRO))
