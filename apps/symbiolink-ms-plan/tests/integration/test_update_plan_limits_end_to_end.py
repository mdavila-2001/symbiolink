import json
from http import HTTPStatus
from uuid import uuid4

import pytest
from django.test import Client

from plans.application.dto.get_account_plan_query import GetAccountPlanQuery
from plans.application.dto.provision_basic_subscription_command import (
    ProvisionBasicSubscriptionCommand,
)
from plans.application.dto.change_plan_command import ChangePlanCommand
from plans.container import (
    build_change_plan_use_case,
    build_get_account_plan_use_case,
    build_provision_basic_subscription_use_case,
)
from plans.domain.models.identifiers import AccountId, EventId
from plans.domain.models.plan_transition import UPGRADE_TO_PRO
from plans.infrastructure.persistence.models import OutboxMessageModel
from tests.fakes.repositories import STARTED_AT

pytestmark = [pytest.mark.integration, pytest.mark.django_db(transaction=True)]


def _provision_pro_account() -> AccountId:
    account_id = AccountId(uuid4())
    build_provision_basic_subscription_use_case().execute(
        ProvisionBasicSubscriptionCommand(
            EventId(uuid4()), "identity.user.registered", account_id, STARTED_AT
        )
    )
    build_change_plan_use_case().execute(
        ChangePlanCommand(account_id, UPGRADE_TO_PRO, STARTED_AT)
    )
    return account_id


def test_given_pro_accounts_when_admin_patches_limits_through_http_then_db_and_outbox_updated() -> None:
    admin_id = uuid4()
    accounts = [_provision_pro_account() for _ in range(3)]
    OutboxMessageModel.objects.all().delete()

    response = Client().patch(
        "/api/v1/admin/plans/PRO/limits",
        data=json.dumps({"maxProfiles": 14, "maxActiveLinks": 60}),
        content_type="application/json",
        headers={"X-Account-Id": str(admin_id), "X-User-Role": "ROLE_ADMIN"},
    )

    assert response.status_code == HTTPStatus.OK
    body = json.loads(response.content)
    assert body["tier"] == "PRO"
    assert (body["maxProfiles"], body["maxActiveLinks"]) == (14, 60)
    assert (body["updatedAccounts"], body["outboxEventsQueued"]) == (3, 3)

    me = build_get_account_plan_use_case().execute(GetAccountPlanQuery(accounts[0]))
    assert (me.entitlements.max_profiles, me.entitlements.max_active_links) == (14, 60)

    outbox_rows = OutboxMessageModel.objects.filter(event_type="plan.entitlements.changed")
    assert outbox_rows.count() == 3
    first_row = outbox_rows.first()
    assert first_row is not None
    sample_payload = first_row.payload["payload"]
    assert isinstance(sample_payload, dict)
    assert (sample_payload["maxProfiles"], sample_payload["maxActiveLinks"]) == (14, 60)


def test_given_non_admin_user_when_patch_limits_then_403_and_limits_unchanged() -> None:
    response = Client().patch(
        "/api/v1/admin/plans/PRO/limits",
        data=json.dumps({"maxProfiles": 99, "maxActiveLinks": 99}),
        content_type="application/json",
        headers={"X-Account-Id": str(uuid4()), "X-User-Role": "ROLE_USER"},
    )

    assert response.status_code == HTTPStatus.FORBIDDEN
    assert json.loads(response.content)["code"] == "ERR_FORBIDDEN_403"
