from dataclasses import replace
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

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
from plans.domain.models.billing_period import add_one_calendar_month
from plans.domain.models.identifiers import AccountId, EventId, PaymentId
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.subscription import (
    NO_PAYMENT_OCCURRED_AT,
    NOT_PAST_DUE,
    Subscription,
)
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
# A payment at NOW pays one calendar month: it falls due on 2026-12-11 15:00.
DUE = add_one_calendar_month(NOW)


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
    payment_id: PaymentId | None = None,
    occurred_at: datetime = NOW,
) -> ApplyPaymentResultCommand:
    event_types = {
        PaymentOutcome.SUCCEEDED: "payment.succeeded",
        PaymentOutcome.FAILED: "payment.failed",
        PaymentOutcome.REFUNDED: "payment.refunded",
    }
    return ApplyPaymentResultCommand(
        event_id=event_id or EventId(uuid4()),
        event_type=event_types[outcome],
        account_id=account_id,
        outcome=outcome,
        plan=plan,
        occurred_at=occurred_at,
        payment_id=payment_id or PaymentId(uuid4()),
    )


def test_given_basico_when_pro_payment_succeeds_then_pro_and_entitlements_event() -> None:
    harness = Harness()
    account = harness.account_on(subscription())

    harness.use_case.execute(command(account, PaymentOutcome.SUCCEEDED, PlanTier.PRO))

    stored = harness.subscription_of(account)
    assert stored.plan.tier is PlanTier.PRO
    assert stored.period.start == NOW
    assert stored.period.is_open_ended is False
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
    assert stored.past_due_since == NOW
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


def test_given_pro_when_payment_refunded_then_downgraded_to_basico_and_entitlements_event() -> None:
    harness = Harness()
    payment_id = PaymentId(uuid4())
    paid_sub = (
        subscription(PlanTier.PRO)
        .settle_payment(STARTED_AT, payment_id)
        .mark_cancel_at_period_end()
    )
    account = harness.account_on(paid_sub)
    other_account = harness.account_on(subscription(PlanTier.ENTERPRISE))

    harness.use_case.execute(command(account, PaymentOutcome.REFUNDED, PlanTier.PRO, payment_id=payment_id))

    stored = harness.subscription_of(account)
    assert stored.plan.tier is PlanTier.BASICO
    assert stored.status is SubscriptionStatus.ACTIVE
    assert stored.period.is_open_ended is True
    assert stored.cancel_at_period_end is False
    assert stored.has_past_due_since is False
    assert stored.has_last_payment_id is False
    assert len(harness.outbox.messages) == 1
    assert harness.subscription_of(other_account).plan.tier is PlanTier.ENTERPRISE


def test_given_enterprise_when_pro_refunded_then_subscription_kept() -> None:
    harness = Harness()
    ent_payment = PaymentId(uuid4())
    account = harness.account_on(subscription(PlanTier.ENTERPRISE).settle_payment(STARTED_AT, ent_payment))

    harness.use_case.execute(command(account, PaymentOutcome.REFUNDED, PlanTier.PRO))

    stored = harness.subscription_of(account)
    assert stored.plan.tier is PlanTier.ENTERPRISE
    assert stored.last_payment_id == ent_payment
    assert harness.outbox.messages == []


def test_given_pro_when_enterprise_refunded_then_subscription_kept() -> None:
    harness = Harness()
    pro_payment = PaymentId(uuid4())
    account = harness.account_on(subscription(PlanTier.PRO).settle_payment(STARTED_AT, pro_payment))

    harness.use_case.execute(command(account, PaymentOutcome.REFUNDED, PlanTier.ENTERPRISE))

    stored = harness.subscription_of(account)
    assert stored.plan.tier is PlanTier.PRO
    assert stored.last_payment_id == pro_payment
    assert harness.outbox.messages == []


def test_given_pro_with_new_payment_when_historical_pro_payment_refunded_then_subscription_kept() -> None:
    harness = Harness()
    old_payment = PaymentId(uuid4())
    new_payment = PaymentId(uuid4())
    account = harness.account_on(subscription(PlanTier.PRO).settle_payment(STARTED_AT, new_payment))

    harness.use_case.execute(
        command(account, PaymentOutcome.REFUNDED, PlanTier.PRO, payment_id=old_payment)
    )

    stored = harness.subscription_of(account)
    assert stored.plan.tier is PlanTier.PRO
    assert stored.last_payment_id == new_payment
    assert harness.outbox.messages == []


def test_given_paid_subscription_without_last_payment_id_when_refunded_then_subscription_kept() -> None:
    harness = Harness()
    account = harness.account_on(subscription(PlanTier.PRO))

    harness.use_case.execute(command(account, PaymentOutcome.REFUNDED, PlanTier.PRO))

    assert harness.subscription_of(account).plan.tier is PlanTier.PRO
    assert harness.outbox.messages == []


def test_given_already_basico_when_payment_refunded_then_no_op_without_event() -> None:
    harness = Harness()
    account = harness.account_on(subscription(PlanTier.BASICO))

    harness.use_case.execute(command(account, PaymentOutcome.REFUNDED, PlanTier.PRO))

    assert harness.subscription_of(account).plan.tier is PlanTier.BASICO
    assert harness.outbox.messages == []


def test_given_refund_before_succeeded_when_succeeded_arrives_later_then_ignored() -> None:
    harness = Harness()
    payment_id = PaymentId(uuid4())
    account = harness.account_on(subscription(PlanTier.BASICO))

    harness.use_case.execute(
        command(account, PaymentOutcome.REFUNDED, PlanTier.PRO, payment_id=payment_id)
    )
    harness.use_case.execute(
        command(account, PaymentOutcome.SUCCEEDED, PlanTier.PRO, payment_id=payment_id)
    )

    assert harness.subscription_of(account).plan.tier is PlanTier.BASICO
    assert harness.outbox.messages == []


@pytest.mark.parametrize("prior_outcome", [PaymentOutcome.SUCCEEDED, PaymentOutcome.REFUNDED])
def test_given_settled_or_refunded_payment_when_late_failed_arrives_then_ignored(
    prior_outcome: PaymentOutcome,
) -> None:
    harness = Harness()
    payment_id = PaymentId(uuid4())
    account = harness.account_on(subscription(PlanTier.BASICO))

    if prior_outcome is PaymentOutcome.SUCCEEDED:
        harness.use_case.execute(
            command(account, PaymentOutcome.SUCCEEDED, PlanTier.PRO, payment_id=payment_id)
        )
        expected_tier = PlanTier.PRO
    else:
        harness.use_case.execute(
            command(account, PaymentOutcome.SUCCEEDED, PlanTier.PRO, payment_id=payment_id)
        )
        harness.use_case.execute(
            command(account, PaymentOutcome.REFUNDED, PlanTier.PRO, payment_id=payment_id)
        )
        expected_tier = PlanTier.BASICO

    harness.use_case.execute(
        command(account, PaymentOutcome.FAILED, PlanTier.PRO, payment_id=payment_id)
    )

    stored = harness.subscription_of(account)
    assert stored.plan.tier is expected_tier
    assert stored.status is SubscriptionStatus.ACTIVE


def test_given_duplicate_refund_event_when_execute_twice_then_applied_once() -> None:
    harness = Harness()
    payment_id = PaymentId(uuid4())
    account = harness.account_on(subscription(PlanTier.PRO).settle_payment(STARTED_AT, payment_id))
    repeated = command(account, PaymentOutcome.REFUNDED, PlanTier.PRO, payment_id=payment_id)

    harness.use_case.execute(repeated)
    harness.use_case.execute(repeated)

    assert harness.subscription_of(account).plan.tier is PlanTier.BASICO
    assert len(harness.outbox.messages) == 1


def test_given_p2_succeeded_when_older_p1_failed_arrives_then_subscription_stays_active() -> None:
    harness = Harness()
    t1 = NOW - timedelta(minutes=10)
    t2 = NOW
    p1, p2 = PaymentId(uuid4()), PaymentId(uuid4())
    account = harness.account_on(subscription(PlanTier.BASICO))

    harness.use_case.execute(
        command(account, PaymentOutcome.SUCCEEDED, PlanTier.PRO, payment_id=p2, occurred_at=t2)
    )
    harness.use_case.execute(
        command(account, PaymentOutcome.FAILED, PlanTier.PRO, payment_id=p1, occurred_at=t1)
    )

    stored = harness.subscription_of(account)
    assert (stored.plan.tier, stored.status, stored.last_payment_id) == (
        PlanTier.PRO,
        SubscriptionStatus.ACTIVE,
        p2,
    )


def test_given_p2_succeeded_when_older_p1_succeeded_arrives_then_p2_and_period_preserved() -> None:
    harness = Harness()
    t1 = NOW - timedelta(minutes=10)
    t2 = NOW
    p1, p2 = PaymentId(uuid4()), PaymentId(uuid4())
    account = harness.account_on(subscription(PlanTier.BASICO))

    harness.use_case.execute(
        command(account, PaymentOutcome.SUCCEEDED, PlanTier.PRO, payment_id=p2, occurred_at=t2)
    )
    harness.use_case.execute(
        command(account, PaymentOutcome.SUCCEEDED, PlanTier.PRO, payment_id=p1, occurred_at=t1)
    )

    stored = harness.subscription_of(account)
    assert stored.last_payment_id == p2
    assert stored.last_payment_occurred_at == t2
    assert stored.period.start == t2


def test_given_p1_failed_first_when_newer_p2_succeeded_arrives_then_subscription_activates() -> None:
    harness = Harness()
    t1 = NOW - timedelta(minutes=10)
    t2 = NOW
    p1, p2 = PaymentId(uuid4()), PaymentId(uuid4())
    account = harness.account_on(subscription(PlanTier.BASICO))

    harness.use_case.execute(
        command(account, PaymentOutcome.FAILED, PlanTier.PRO, payment_id=p1, occurred_at=t1)
    )
    harness.use_case.execute(
        command(account, PaymentOutcome.SUCCEEDED, PlanTier.PRO, payment_id=p2, occurred_at=t2)
    )

    stored = harness.subscription_of(account)
    assert (stored.plan.tier, stored.status, stored.last_payment_id) == (
        PlanTier.PRO,
        SubscriptionStatus.ACTIVE,
        p2,
    )


def test_given_refunded_to_basico_when_older_p1_succeeded_arrives_then_watermark_blocks_reactivation() -> None:
    harness = Harness()
    t1 = NOW - timedelta(minutes=10)
    t2 = NOW
    t3 = NOW + timedelta(minutes=5)
    p1, p2 = PaymentId(uuid4()), PaymentId(uuid4())
    account = harness.account_on(subscription(PlanTier.BASICO))

    harness.use_case.execute(
        command(account, PaymentOutcome.SUCCEEDED, PlanTier.PRO, payment_id=p2, occurred_at=t2)
    )
    harness.use_case.execute(
        command(account, PaymentOutcome.REFUNDED, PlanTier.PRO, payment_id=p2, occurred_at=t3)
    )
    harness.use_case.execute(
        command(account, PaymentOutcome.SUCCEEDED, PlanTier.PRO, payment_id=p1, occurred_at=t1)
    )

    stored = harness.subscription_of(account)
    assert stored.plan.tier is PlanTier.BASICO
    assert stored.last_payment_occurred_at == t2


def test_given_active_p2_when_newer_p3_renewal_fails_then_past_due() -> None:
    harness = Harness()
    t2 = NOW
    t3 = NOW + timedelta(days=30)
    p2, p3 = PaymentId(uuid4()), PaymentId(uuid4())
    account = harness.account_on(subscription(PlanTier.BASICO))

    harness.use_case.execute(
        command(account, PaymentOutcome.SUCCEEDED, PlanTier.PRO, payment_id=p2, occurred_at=t2)
    )
    harness.use_case.execute(
        command(account, PaymentOutcome.FAILED, PlanTier.PRO, payment_id=p3, occurred_at=t3)
    )

    stored = harness.subscription_of(account)
    assert (stored.plan.tier, stored.status) == (PlanTier.PRO, SubscriptionStatus.PAST_DUE)


def test_given_enterprise_when_different_tier_pro_fails_or_older_pro_succeeds_then_ignored() -> None:
    harness = Harness()
    p_ent = PaymentId(uuid4())
    p_pro = PaymentId(uuid4())
    account = harness.account_on(subscription(PlanTier.BASICO))

    harness.use_case.execute(
        command(
            account,
            PaymentOutcome.SUCCEEDED,
            PlanTier.ENTERPRISE,
            payment_id=p_ent,
            occurred_at=NOW,
        )
    )
    harness.use_case.execute(
        command(
            account,
            PaymentOutcome.FAILED,
            PlanTier.PRO,
            payment_id=p_pro,
            occurred_at=NOW + timedelta(minutes=1),
        )
    )
    harness.use_case.execute(
        command(
            account,
            PaymentOutcome.SUCCEEDED,
            PlanTier.PRO,
            payment_id=p_pro,
            occurred_at=NOW + timedelta(minutes=2),
        )
    )

    stored = harness.subscription_of(account)
    assert (stored.plan.tier, stored.status, stored.last_payment_id) == (
        PlanTier.ENTERPRISE,
        SubscriptionStatus.ACTIVE,
        p_ent,
    )


def test_given_equal_occurred_at_when_two_payments_arrive_in_either_order_then_higher_uuid_wins() -> None:
    low_id = PaymentId(UUID("00000000-0000-0000-0000-000000000001"))
    high_id = PaymentId(UUID("ffffffff-ffff-ffff-ffff-ffffffffffff"))

    h1 = Harness()
    a1 = h1.account_on(subscription(PlanTier.BASICO))
    h1.use_case.execute(
        command(a1, PaymentOutcome.SUCCEEDED, PlanTier.PRO, payment_id=low_id, occurred_at=NOW)
    )
    h1.use_case.execute(
        command(a1, PaymentOutcome.SUCCEEDED, PlanTier.PRO, payment_id=high_id, occurred_at=NOW)
    )

    h2 = Harness()
    a2 = h2.account_on(subscription(PlanTier.BASICO))
    h2.use_case.execute(
        command(a2, PaymentOutcome.SUCCEEDED, PlanTier.PRO, payment_id=high_id, occurred_at=NOW)
    )
    h2.use_case.execute(
        command(a2, PaymentOutcome.SUCCEEDED, PlanTier.PRO, payment_id=low_id, occurred_at=NOW)
    )

    assert h1.subscription_of(a1).last_payment_id == high_id
    assert h2.subscription_of(a2).last_payment_id == high_id


def test_given_legacy_event_without_occurred_at_when_executed_then_subscription_unchanged() -> None:
    harness = Harness()
    account = harness.account_on(subscription(PlanTier.BASICO))

    harness.use_case.execute(
        command(
            account,
            PaymentOutcome.SUCCEEDED,
            PlanTier.PRO,
            occurred_at=NO_PAYMENT_OCCURRED_AT,
        )
    )

    stored = harness.subscription_of(account)
    assert stored.plan.tier is PlanTier.BASICO
    assert harness.outbox.messages == []


def test_given_p1_paid_and_p2_failed_after_due_when_older_p3_succeeded_arrives_late_then_remains_past_due() -> None:
    harness = Harness()
    account = harness.account_on(subscription(PlanTier.BASICO))
    t_1000 = NOW
    t_1030 = DUE + timedelta(minutes=30)
    t_1100 = DUE + timedelta(hours=1)
    p1, p2, p3 = PaymentId(uuid4()), PaymentId(uuid4()), PaymentId(uuid4())

    harness.use_case.execute(
        command(account, PaymentOutcome.SUCCEEDED, PlanTier.PRO, payment_id=p1, occurred_at=t_1000)
    )
    harness.use_case.execute(
        command(account, PaymentOutcome.FAILED, PlanTier.PRO, payment_id=p2, occurred_at=t_1100)
    )
    harness.use_case.execute(
        command(account, PaymentOutcome.SUCCEEDED, PlanTier.PRO, payment_id=p3, occurred_at=t_1030)
    )

    stored = harness.subscription_of(account)
    assert stored.status is SubscriptionStatus.PAST_DUE
    assert stored.past_due_since == DUE
    assert stored.last_payment_id == p1
    assert stored.last_event_occurred_at == t_1100


def test_given_p1_paid_and_p2_failed_after_due_when_newer_p3_succeeded_then_settles_active() -> None:
    harness = Harness()
    account = harness.account_on(subscription(PlanTier.BASICO))
    t_1000 = NOW
    t_1100 = DUE + timedelta(hours=1)
    t_1130 = DUE + timedelta(hours=1, minutes=30)
    p1, p2, p3 = PaymentId(uuid4()), PaymentId(uuid4()), PaymentId(uuid4())

    harness.use_case.execute(
        command(account, PaymentOutcome.SUCCEEDED, PlanTier.PRO, payment_id=p1, occurred_at=t_1000)
    )
    harness.use_case.execute(
        command(account, PaymentOutcome.FAILED, PlanTier.PRO, payment_id=p2, occurred_at=t_1100)
    )
    harness.use_case.execute(
        command(account, PaymentOutcome.SUCCEEDED, PlanTier.PRO, payment_id=p3, occurred_at=t_1130)
    )

    stored = harness.subscription_of(account)
    assert stored.status is SubscriptionStatus.ACTIVE
    assert stored.past_due_since == NOT_PAST_DUE
    assert stored.last_payment_id == p3
    assert stored.last_payment_occurred_at == t_1130
    assert stored.last_event_occurred_at == t_1130


def test_given_paid_month_running_when_payment_fails_then_subscription_stays_active() -> None:
    harness = Harness()
    account = harness.account_on(subscription(PlanTier.BASICO))
    harness.use_case.execute(command(account, PaymentOutcome.SUCCEEDED, PlanTier.PRO, occurred_at=NOW))
    paid = harness.subscription_of(account)

    harness.use_case.execute(
        command(account, PaymentOutcome.FAILED, PlanTier.PRO, occurred_at=NOW + timedelta(days=5))
    )

    stored = harness.subscription_of(account)
    assert stored.status is SubscriptionStatus.ACTIVE
    assert stored.past_due_since == NOT_PAST_DUE
    assert stored.period == paid.period


def test_given_settled_payment_when_its_success_is_delivered_again_later_then_period_is_not_restarted() -> None:
    harness = Harness()
    account = harness.account_on(subscription(PlanTier.BASICO))
    p1 = PaymentId(uuid4())
    harness.use_case.execute(
        command(account, PaymentOutcome.SUCCEEDED, PlanTier.PRO, payment_id=p1, occurred_at=NOW)
    )

    harness.use_case.execute(
        command(
            account,
            PaymentOutcome.SUCCEEDED,
            PlanTier.PRO,
            payment_id=p1,
            occurred_at=NOW + timedelta(days=20),
        )
    )

    stored = harness.subscription_of(account)
    assert (stored.period.start, stored.period.end) == (NOW, DUE)
    assert len(harness.outbox.messages) == 1


def test_given_p1_succeeded_then_refunded_when_late_p1_succeeded_arrives_then_blocked() -> None:
    harness = Harness()
    account = harness.account_on(subscription(PlanTier.BASICO))
    t1 = NOW
    t2 = NOW + timedelta(minutes=10)
    p1 = PaymentId(uuid4())

    harness.use_case.execute(
        command(account, PaymentOutcome.SUCCEEDED, PlanTier.PRO, payment_id=p1, occurred_at=t1)
    )
    harness.use_case.execute(
        command(account, PaymentOutcome.REFUNDED, PlanTier.PRO, payment_id=p1, occurred_at=t2)
    )
    harness.use_case.execute(
        command(account, PaymentOutcome.SUCCEEDED, PlanTier.PRO, payment_id=p1, occurred_at=t1)
    )

    stored = harness.subscription_of(account)
    assert stored.plan.tier is PlanTier.BASICO
    assert stored.has_last_payment_id is False
    assert stored.last_payment_occurred_at == t1
    assert stored.last_event_occurred_at == t2
