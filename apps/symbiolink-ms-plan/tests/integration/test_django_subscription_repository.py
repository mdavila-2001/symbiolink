from datetime import UTC, datetime
from uuid import UUID, uuid4

import pytest

from plans.domain.models.identifiers import AccountId
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.subscription import MissingSubscription, Subscription
from plans.infrastructure.adapters.django_plan_definition_repository import (
    DjangoPlanDefinitionRepository,
)
from plans.infrastructure.adapters.django_subscription_repository import (
    DjangoSubscriptionRepository,
)
from plans.infrastructure.persistence.models import SubscriptionModel

pytestmark = [pytest.mark.integration, pytest.mark.django_db]

STARTED_AT = datetime(2026, 11, 1, 12, 0, tzinfo=UTC)
BASICO_ID = UUID("11111111-1111-1111-1111-111111111111")


def provisioned(account: AccountId) -> Subscription:
    plan = DjangoPlanDefinitionRepository().get_by_tier(PlanTier.BASICO)
    return Subscription.provision(account, plan, STARTED_AT)


def test_given_subscription_when_added_twice_then_one_row_pointing_to_the_basico_seed() -> None:
    repository = DjangoSubscriptionRepository()
    account = AccountId(uuid4())
    first = provisioned(account)

    repository.add_if_absent(first)
    repository.add_if_absent(provisioned(account))

    rows = SubscriptionModel.objects.filter(account_id=account)
    assert rows.count() == 1
    assert rows.get().plan_definition_id == BASICO_ID
    assert rows.get().id == first.id


def test_given_open_ended_subscription_when_round_tripped_then_period_end_is_still_open() -> None:
    repository = DjangoSubscriptionRepository()
    account = AccountId(uuid4())
    repository.add_if_absent(provisioned(account))

    found = repository.find_by_account(account)

    assert isinstance(found, Subscription)
    assert found.period.is_open_ended is True
    assert found.period.start == STARTED_AT


def test_given_unknown_account_when_find_then_missing_subscription() -> None:
    account = AccountId(uuid4())

    found = DjangoSubscriptionRepository().find_by_account(account)

    assert found == MissingSubscription(account)


def test_given_a_subscription_when_replace_plan_then_only_the_plan_changes() -> None:
    repository = DjangoSubscriptionRepository()
    account = AccountId(uuid4())
    original = provisioned(account)
    repository.add_if_absent(original)
    pro = DjangoPlanDefinitionRepository().get_by_tier(PlanTier.PRO)

    repository.replace_plan(original.change_plan(pro))

    found = repository.find_by_account(account)
    assert isinstance(found, Subscription)
    assert (found.id, found.plan.tier, found.period) == (original.id, PlanTier.PRO, original.period)


def test_given_a_wrong_account_when_replace_plan_then_nothing_is_updated() -> None:
    repository = DjangoSubscriptionRepository()
    account = AccountId(uuid4())
    original = provisioned(account)
    repository.add_if_absent(original)
    pro = DjangoPlanDefinitionRepository().get_by_tier(PlanTier.PRO)
    impostor = Subscription(
        id=original.id,
        account_id=AccountId(uuid4()),
        plan=pro,
        status=original.status,
        period=original.period,
    )

    repository.replace_plan(impostor)

    assert SubscriptionModel.objects.get(account_id=account).plan_definition_id == BASICO_ID


def test_given_a_subscription_when_found_for_update_then_it_is_the_same_as_a_plain_find() -> None:
    repository = DjangoSubscriptionRepository()
    account = AccountId(uuid4())
    repository.add_if_absent(provisioned(account))

    assert repository.find_by_account_for_update(account) == repository.find_by_account(account)
