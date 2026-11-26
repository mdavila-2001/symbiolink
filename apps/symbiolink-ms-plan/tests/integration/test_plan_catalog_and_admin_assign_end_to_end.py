import json
from http import HTTPStatus
from uuid import uuid4

import pytest
from django.test import Client

from plans.application.dto.provision_basic_subscription_command import (
    ProvisionBasicSubscriptionCommand,
)
from plans.container import build_provision_basic_subscription_use_case
from plans.domain.models.identifiers import AccountId, EventId
from plans.infrastructure.persistence.models import OutboxMessageModel, SubscriptionModel
from tests.fakes.repositories import STARTED_AT

pytestmark = [pytest.mark.integration, pytest.mark.django_db(transaction=True)]


def test_given_real_ddl_when_get_plans_and_admin_assign_then_persisted_and_outbox_emitted() -> None:
    account_id = AccountId(uuid4())
    admin_id = uuid4()
    build_provision_basic_subscription_use_case().execute(
        ProvisionBasicSubscriptionCommand(
            EventId(uuid4()), "identity.user.registered", account_id, STARTED_AT
        )
    )
    OutboxMessageModel.objects.all().delete()

    catalog_res = Client().get("/api/v1/plans", headers={"X-Account-Id": str(account_id)})
    assert catalog_res.status_code == HTTPStatus.OK
    tiers = [item["tier"] for item in json.loads(catalog_res.content)["items"]]
    assert tiers == ["BASICO", "PRO", "ULTRA"]

    assign_res = Client().patch(
        f"/api/v1/admin/plans/accounts/{account_id}",
        data=json.dumps({"tier": "PRO"}),
        content_type="application/json",
        headers={"X-Account-Id": str(admin_id), "X-User-Role": "ROLE_ADMIN"},
    )
    assert assign_res.status_code == HTTPStatus.OK
    assert json.loads(assign_res.content)["tier"] == "PRO"
    sub = SubscriptionModel.objects.get(account_id=account_id)
    assert sub.plan_definition.code == "PRO"
    assert OutboxMessageModel.objects.filter(
        aggregate_id=str(account_id), event_type="plan.entitlements.changed"
    ).count() == 1

    list_res = Client().get(
        "/api/v1/admin/plans/accounts",
        {"ids": f"{account_id},{uuid4()}"},
        headers={"X-Account-Id": str(admin_id), "X-User-Role": "ROLE_ADMIN"},
    )
    assert list_res.status_code == HTTPStatus.OK
    assert json.loads(list_res.content)["items"] == [
        {"accountId": str(account_id), "tier": "PRO", "status": "ACTIVE"}
    ]
