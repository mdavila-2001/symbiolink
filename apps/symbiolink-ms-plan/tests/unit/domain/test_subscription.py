from dataclasses import replace
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from uuid import UUID, uuid4

import pytest

from plans.domain.exceptions import InvalidPlanTransitionException
from plans.domain.models.billing_period import BillingPeriod
from plans.domain.models.identifiers import AccountId, PlanDefinitionId
from plans.domain.models.plan_definition import PlanDefinition
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.subscription import NOT_PAST_DUE, Subscription
from plans.domain.models.subscription_status import SubscriptionStatus

STARTED_AT = datetime(2026, 11, 1, 12, 0, tzinfo=UTC)
# A payment at STARTED_AT pays November: the next month is owed from 2026-12-01 12:00.
DUE = datetime(2026, 12, 1, 12, 0, tzinfo=UTC)
BASICO_PLAN = PlanDefinition(
    id=PlanDefinitionId(UUID("11111111-1111-1111-1111-111111111111")),
    tier=PlanTier.BASICO,
    name="Plan Básico",
    price=Decimal("0.00"),
    currency="USD",
)
PRO_FOR_STATUS = PlanDefinition(
    id=PlanDefinitionId(UUID("22222222-2222-2222-2222-222222222222")),
    tier=PlanTier.PRO,
    name="Plan Profesional",
    price=Decimal("9.99"),
    currency="USD",
)


def test_given_account_and_plan_when_provision_then_active_and_open_ended() -> None:
    account = AccountId(uuid4())

    subscription = Subscription.provision(account, BASICO_PLAN, STARTED_AT)

    assert subscription.account_id == account
    assert subscription.plan == BASICO_PLAN
    assert subscription.status is SubscriptionStatus.ACTIVE
    assert subscription.period.start == STARTED_AT
    assert subscription.period.is_open_ended is True


def test_given_subscription_when_change_plan_then_same_identity_and_new_plan() -> None:
    pro = PlanDefinition(
        id=PlanDefinitionId(UUID("22222222-2222-2222-2222-222222222222")),
        tier=PlanTier.PRO,
        name="Plan Profesional",
        price=Decimal("9.99"),
        currency="USD",
    )
    original = Subscription.provision(AccountId(uuid4()), BASICO_PLAN, STARTED_AT)

    changed = original.change_plan(pro)

    assert changed.plan == pro
    assert (changed.id, changed.account_id, changed.period) == (
        original.id,
        original.account_id,
        original.period,
    )
    assert original.plan == BASICO_PLAN


def test_given_two_provisions_when_compared_then_ids_differ() -> None:
    account = AccountId(uuid4())

    first = Subscription.provision(account, BASICO_PLAN, STARTED_AT)
    second = Subscription.provision(account, BASICO_PLAN, STARTED_AT)

    assert first.id != second.id


def test_given_active_paid_subscription_when_payment_fails_then_past_due() -> None:
    paid = Subscription.provision(AccountId(uuid4()), PRO_FOR_STATUS, STARTED_AT)

    assert paid.fail_payment().status is SubscriptionStatus.PAST_DUE


def test_given_free_subscription_when_payment_fails_then_unchanged() -> None:
    free = Subscription.provision(AccountId(uuid4()), BASICO_PLAN, STARTED_AT)

    assert free.fail_payment() == free


def test_given_past_due_when_payment_settles_then_active() -> None:
    overdue = replace(
        Subscription.provision(AccountId(uuid4()), PRO_FOR_STATUS, STARTED_AT),
        status=SubscriptionStatus.PAST_DUE,
    )

    assert overdue.settle_payment().status is SubscriptionStatus.ACTIVE


def test_given_active_paid_when_fail_payment_twice_then_past_due_since_is_not_reset() -> None:
    first_failure = STARTED_AT + timedelta(days=5)
    second_failure = STARTED_AT + timedelta(days=8)
    paid = Subscription.provision(AccountId(uuid4()), PRO_FOR_STATUS, STARTED_AT)

    overdue_once = paid.fail_payment(first_failure)
    overdue_twice = overdue_once.fail_payment(second_failure)

    assert overdue_once.status is SubscriptionStatus.PAST_DUE
    assert overdue_once.past_due_since == first_failure
    assert overdue_twice.past_due_since == first_failure


def test_given_past_due_when_settle_payment_with_paid_at_then_one_month_is_paid_and_past_due_cleared() -> None:
    paid_at = STARTED_AT + timedelta(days=3)
    overdue = Subscription.provision(AccountId(uuid4()), PRO_FOR_STATUS, STARTED_AT).fail_payment(
        STARTED_AT + timedelta(days=1)
    )

    settled = overdue.settle_payment(paid_at)

    assert settled.status is SubscriptionStatus.ACTIVE
    assert settled.has_past_due_since is False
    assert settled.past_due_since == NOT_PAST_DUE
    assert settled.period == BillingPeriod.monthly_from(paid_at)


def test_given_paid_or_basic_subscription_when_mark_cancel_at_period_end_then_paid_marks_and_basic_raises() -> None:
    paid = Subscription.provision(AccountId(uuid4()), PRO_FOR_STATUS, STARTED_AT).settle_payment(STARTED_AT)
    canceled = paid.mark_cancel_at_period_end()
    assert canceled.cancel_at_period_end is True

    basic = Subscription.provision(AccountId(uuid4()), BASICO_PLAN, STARTED_AT)
    with pytest.raises(InvalidPlanTransitionException):
        basic.mark_cancel_at_period_end()


def test_given_past_due_or_canceled_subscription_when_is_expired_at_checked_then_respects_boundaries() -> None:
    overdue = Subscription.provision(AccountId(uuid4()), PRO_FOR_STATUS, STARTED_AT).fail_payment(STARTED_AT)
    assert overdue.is_expired_at(STARTED_AT + timedelta(days=6)) is False
    assert overdue.is_expired_at(STARTED_AT + timedelta(days=7)) is True
    assert overdue.is_expired_at(STARTED_AT + timedelta(days=8)) is True

    canceled = (
        Subscription.provision(AccountId(uuid4()), PRO_FOR_STATUS, STARTED_AT)
        .settle_payment(STARTED_AT)
        .mark_cancel_at_period_end()
    )
    assert canceled.is_expired_at(STARTED_AT + timedelta(days=29)) is False
    assert canceled.is_expired_at(STARTED_AT + timedelta(days=30)) is True


def test_given_canceled_paid_month_when_a_charge_fails_midway_then_it_still_ends_at_period_end() -> None:
    canceled = (
        Subscription.provision(AccountId(uuid4()), PRO_FOR_STATUS, STARTED_AT)
        .settle_payment(STARTED_AT)
        .mark_cancel_at_period_end()
    )

    failed_midway = canceled.fail_payment(STARTED_AT + timedelta(days=5))

    assert failed_midway == canceled
    assert failed_midway.is_expired_at(DUE - timedelta(minutes=1)) is False
    assert failed_midway.is_expired_at(DUE) is True


def test_given_paid_month_running_when_payment_fails_then_nothing_changes() -> None:
    paid = Subscription.provision(AccountId(uuid4()), PRO_FOR_STATUS, STARTED_AT).settle_payment(STARTED_AT)

    failed = paid.fail_payment(STARTED_AT + timedelta(days=5))

    assert failed == paid
    assert failed.is_expired_at(STARTED_AT + timedelta(days=12)) is False


def test_given_paid_month_ended_when_payment_fails_then_past_due_since_the_due_date() -> None:
    paid = Subscription.provision(AccountId(uuid4()), PRO_FOR_STATUS, STARTED_AT).settle_payment(STARTED_AT)
    failed_at = DUE + timedelta(days=2)

    overdue = paid.fail_payment(failed_at)

    assert overdue.status is SubscriptionStatus.PAST_DUE
    assert overdue.past_due_since == DUE
    assert overdue.last_event_occurred_at == failed_at
    assert overdue.is_expired_at(DUE + timedelta(days=7) - timedelta(minutes=1)) is False
    assert overdue.is_expired_at(DUE + timedelta(days=7)) is True


def test_given_paid_month_when_is_due_at_checked_then_due_only_from_period_end() -> None:
    paid = Subscription.provision(AccountId(uuid4()), PRO_FOR_STATUS, STARTED_AT).settle_payment(STARTED_AT)

    assert paid.is_due_at(DUE - timedelta(minutes=1)) is False
    assert paid.is_due_at(DUE) is True
    assert paid.mark_cancel_at_period_end().is_due_at(DUE) is False
    assert Subscription.provision(AccountId(uuid4()), PRO_FOR_STATUS, STARTED_AT).is_due_at(DUE) is False
    assert Subscription.provision(AccountId(uuid4()), BASICO_PLAN, STARTED_AT).is_due_at(DUE) is False


def test_given_unpaid_month_when_fall_due_then_past_due_since_period_end_and_event_time_untouched() -> None:
    paid = Subscription.provision(AccountId(uuid4()), PRO_FOR_STATUS, STARTED_AT).settle_payment(
        STARTED_AT, occurred_at=STARTED_AT
    )

    overdue = paid.fall_due(DUE + timedelta(hours=3))

    assert overdue.status is SubscriptionStatus.PAST_DUE
    assert overdue.past_due_since == DUE
    assert overdue.last_event_occurred_at == STARTED_AT
    assert paid.fall_due(DUE - timedelta(minutes=1)) == paid


def test_given_unpaid_month_never_marked_past_due_when_grace_runs_out_then_it_expires() -> None:
    paid = Subscription.provision(AccountId(uuid4()), PRO_FOR_STATUS, STARTED_AT).settle_payment(STARTED_AT)

    assert paid.is_expired_at(DUE + timedelta(days=7) - timedelta(minutes=1)) is False
    assert paid.is_expired_at(DUE + timedelta(days=7)) is True


def test_given_past_due_month_when_paid_during_grace_then_active_for_one_more_month() -> None:
    renewed_at = DUE + timedelta(days=3)
    overdue = (
        Subscription.provision(AccountId(uuid4()), PRO_FOR_STATUS, STARTED_AT)
        .settle_payment(STARTED_AT)
        .fall_due(DUE)
    )

    renewed = overdue.settle_payment(renewed_at)

    assert renewed.status is SubscriptionStatus.ACTIVE
    assert renewed.past_due_since == NOT_PAST_DUE
    assert renewed.period == BillingPeriod.monthly_from(renewed_at)
    assert renewed.is_due_at(DUE + timedelta(days=8)) is False


def test_given_payment_events_when_settled_failed_and_downgraded_then_advances_last_event_occurred_at() -> None:
    t1 = STARTED_AT
    t2 = DUE + timedelta(days=1)
    t3 = DUE + timedelta(days=2)

    sub = Subscription.provision(AccountId(uuid4()), PRO_FOR_STATUS, STARTED_AT)
    assert sub.has_last_event_occurred_at is False

    settled = sub.settle_payment(occurred_at=t1)
    assert settled.last_event_occurred_at == t1

    failed = settled.fail_payment(occurred_at=t2)
    assert failed.last_event_occurred_at == t2

    downgraded = failed.change_plan(BASICO_PLAN, occurred_at=t3)
    assert downgraded.last_event_occurred_at == t3
    assert downgraded.last_payment_occurred_at == t1
    assert downgraded.has_last_payment_id is False
