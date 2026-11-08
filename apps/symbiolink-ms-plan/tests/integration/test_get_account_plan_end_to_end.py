import json
from http import HTTPStatus
from uuid import uuid4

import pytest
from django.test import Client

from plans.domain.models.identifiers import AccountId
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.subscription import Subscription
from plans.infrastructure.adapters.django_plan_definition_repository import (
    DjangoPlanDefinitionRepository,
)
from plans.infrastructure.adapters.django_subscription_repository import (
    DjangoSubscriptionRepository,
)
from plans.interfaces.api.security import ACCOUNT_ID_HEADER
from tests.fakes.repositories import STARTED_AT

pytestmark = [pytest.mark.integration, pytest.mark.django_db]

PATH = "/api/v1/plans/me"


def test_given_provisioned_account_when_get_plans_me_then_200_basico_payload() -> None:
    account = AccountId(uuid4())
    plan = DjangoPlanDefinitionRepository().get_by_tier(PlanTier.BASICO)
    DjangoSubscriptionRepository().add_if_absent(Subscription.provision(account, plan, STARTED_AT))

    response = Client().get(PATH, headers={ACCOUNT_ID_HEADER: str(account)})

    body = json.loads(response.content)
    assert response.status_code == HTTPStatus.OK
    assert body["tier"] == "BASICO"
    assert body["accountId"] == str(account)
    assert body["currentPeriodEnd"] is None
    assert body["entitlements"]["maxActiveLinks"] == 5


def test_given_unprovisioned_account_when_get_plans_me_then_409_with_retry_after() -> None:
    response = Client().get(PATH, headers={ACCOUNT_ID_HEADER: str(uuid4())})

    assert response.status_code == HTTPStatus.CONFLICT
    assert response["Retry-After"] == "5"
    assert json.loads(response.content)["code"] == "ERR_SUBSCRIPTION_NOT_READY_409"
