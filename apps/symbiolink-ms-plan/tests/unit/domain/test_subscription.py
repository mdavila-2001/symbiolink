from dataclasses import replace
from datetime import UTC, datetime
from decimal import Decimal
from uuid import UUID, uuid4

from plans.domain.models.identifiers import AccountId, PlanDefinitionId
from plans.domain.models.plan_definition import PlanDefinition
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.subscription import Subscription
from plans.domain.models.subscription_status import SubscriptionStatus

STARTED_AT = datetime(2026, 11, 1, 12, 0, tzinfo=UTC)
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
