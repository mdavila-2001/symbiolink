from datetime import UTC, datetime, timedelta
from decimal import Decimal
from uuid import UUID, uuid4

from plans.domain.models.billing_period import NO_PERIOD_END, BillingPeriod
from plans.domain.models.identifiers import NO_PAYMENT_ID, PaymentId
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.subscription import NO_PAYMENT_OCCURRED_AT, NOT_PAST_DUE
from plans.domain.models.subscription_status import SubscriptionStatus
from plans.infrastructure.persistence.mappers import (
    to_billing_period,
    to_db_last_event_occurred_at,
    to_db_last_payment_id,
    to_db_last_payment_occurred_at,
    to_db_past_due_since,
    to_db_period_end,
    to_last_event_occurred_at,
    to_last_payment_id,
    to_last_payment_occurred_at,
    to_past_due_since,
    to_plan_definition,
    to_subscription,
)
from plans.infrastructure.persistence.models import PlanDefinitionModel, SubscriptionModel

START = datetime(2026, 11, 1, 12, 0, tzinfo=UTC)
BASICO_ID = UUID("11111111-1111-1111-1111-111111111111")


def definition_row() -> PlanDefinitionModel:
    return PlanDefinitionModel(
        id=BASICO_ID,
        code="BASICO",
        name="Plan Básico",
        price=Decimal("0.00"),
        currency="USD",
    )


def test_given_null_period_end_when_to_billing_period_then_no_period_end() -> None:
    assert to_billing_period(START, None).end == NO_PERIOD_END


def test_given_real_period_end_when_to_billing_period_then_it_is_kept() -> None:
    end = START + timedelta(days=30)

    assert to_billing_period(START, end) == BillingPeriod(START, end)


def test_given_open_ended_period_when_to_db_period_end_then_none() -> None:
    assert to_db_period_end(BillingPeriod.open_ended_from(START)) is None


def test_given_closed_period_when_to_db_period_end_then_the_end() -> None:
    end = START + timedelta(days=30)

    assert to_db_period_end(BillingPeriod(START, end)) == end


def test_given_definition_row_when_to_plan_definition_then_enum_tier_and_decimal_price() -> None:
    plan = to_plan_definition(definition_row())

    assert plan.tier is PlanTier.BASICO
    assert plan.price == Decimal("0.00")
    assert plan.id == BASICO_ID


def test_given_subscription_row_when_to_subscription_then_domain_subscription() -> None:
    account = uuid4()
    row = SubscriptionModel(
        id=uuid4(),
        account_id=account,
        plan_definition=definition_row(),
        status="ACTIVE",
        current_period_start=START,
        current_period_end=None,
    )

    subscription = to_subscription(row)

    assert subscription.account_id == account
    assert subscription.status is SubscriptionStatus.ACTIVE
    assert subscription.period.is_open_ended is True
    assert subscription.plan.tier is PlanTier.BASICO
    assert subscription.cancel_at_period_end is False
    assert subscription.past_due_since == NOT_PAST_DUE
    assert to_db_past_due_since(subscription) is None


def test_given_past_due_since_when_mapped_then_round_trips_between_db_and_domain() -> None:
    assert to_past_due_since(None) == NOT_PAST_DUE
    assert to_past_due_since(START) == START


def test_given_last_payment_id_when_mapped_then_round_trips_between_db_and_domain() -> None:
    payment_uuid = uuid4()
    assert to_last_payment_id(None) == NO_PAYMENT_ID
    assert to_last_payment_id(payment_uuid) == PaymentId(payment_uuid)
    assert to_db_last_payment_id(to_subscription(
        SubscriptionModel(
            id=uuid4(),
            account_id=uuid4(),
            plan_definition=definition_row(),
            status="ACTIVE",
            current_period_start=START,
            current_period_end=None,
            last_payment_id=None,
        )
    )) is None


def test_given_last_payment_occurred_at_when_mapped_then_round_trips_between_db_and_domain() -> None:
    assert to_last_payment_occurred_at(None) == NO_PAYMENT_OCCURRED_AT
    assert to_last_payment_occurred_at(START) == START
    sub = to_subscription(
        SubscriptionModel(
            id=uuid4(),
            account_id=uuid4(),
            plan_definition=definition_row(),
            status="ACTIVE",
            current_period_start=START,
            current_period_end=None,
            last_payment_occurred_at=START,
        )
    )
    assert sub.last_payment_occurred_at == START
    assert to_db_last_payment_occurred_at(sub) == START


def test_given_last_event_occurred_at_when_mapped_then_round_trips_between_db_and_domain() -> None:
    assert to_last_event_occurred_at(None) == NO_PAYMENT_OCCURRED_AT
    assert to_last_event_occurred_at(START) == START
    sub = to_subscription(
        SubscriptionModel(
            id=uuid4(),
            account_id=uuid4(),
            plan_definition=definition_row(),
            status="ACTIVE",
            current_period_start=START,
            current_period_end=None,
            last_event_occurred_at=START,
        )
    )
    assert sub.last_event_occurred_at == START
    assert to_db_last_event_occurred_at(sub) == START
