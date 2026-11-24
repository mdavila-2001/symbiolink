import json
from http import HTTPStatus
from uuid import uuid4

import pytest
from django.db import transaction
from django.test import Client

from plans.application.dto.get_account_plan_query import GetAccountPlanQuery
from plans.application.dto.provision_basic_subscription_command import (
    ProvisionBasicSubscriptionCommand,
)
from plans.application.dto.change_plan_command import ChangePlanCommand
from plans.container import (
    build_broadcast_tier_limits_use_case,
    build_change_plan_use_case,
    build_get_account_plan_use_case,
    build_provision_basic_subscription_use_case,
    build_update_plan_limits_use_case,
)
from plans.domain.models.identifiers import AccountId, EventId
from plans.infrastructure.adapters.django_plan_definition_repository import (
    DjangoPlanDefinitionRepository,
)
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.plan_tier_limits import PlanTierLimits
from plans.domain.models.plan_transition import UPGRADE_TO_PRO
from plans.infrastructure.persistence.models import (
    OutboxMessageModel,
    PlanDefinitionModel,
    PlanLimitChangeModel,
    SubscriptionModel,
)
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


def _patch_limits(admin_id: object, tier: str, max_profiles: int, max_links: int) -> dict[str, object]:
    response = Client().patch(
        f"/api/v1/admin/plans/{tier}/limits",
        data=json.dumps({"maxProfiles": max_profiles, "maxActiveLinks": max_links}),
        content_type="application/json",
        headers={"X-Account-Id": str(admin_id), "X-User-Role": "ROLE_ADMIN"},
    )
    assert response.status_code == HTTPStatus.OK
    body: dict[str, object] = json.loads(response.content)
    return body


def test_given_an_identical_second_patch_then_no_events_are_emitted_and_the_audit_row_is_unique() -> None:
    admin_id = uuid4()
    [_provision_pro_account() for _ in range(2)]
    OutboxMessageModel.objects.all().delete()

    first = _patch_limits(admin_id, "PRO", 17, 70)
    events_after_first = OutboxMessageModel.objects.filter(
        event_type="plan.entitlements.changed"
    ).count()
    second = _patch_limits(admin_id, "PRO", 17, 70)

    assert first["updatedAccounts"] == events_after_first >= 2
    assert second["updatedAccounts"] == 0
    assert OutboxMessageModel.objects.filter(event_type="plan.entitlements.changed").count() == events_after_first
    audit = PlanLimitChangeModel.objects.filter(tier="PRO", admin_account_id=admin_id)
    assert audit.count() == 1
    row = audit.get()
    assert (row.new_max_profiles, row.new_max_active_links) == (17, 70)
    assert row.revision == PlanDefinitionModel.objects.get(code="PRO").limits_revision


def test_given_accounts_left_pending_when_the_broadcast_is_resumed_then_each_gets_one_event() -> None:
    admin_id = uuid4()
    accounts = [_provision_pro_account() for _ in range(3)]
    OutboxMessageModel.objects.all().delete()
    # The limits change committed but the process died before broadcasting anything.
    with transaction.atomic():
        DjangoPlanDefinitionRepository().update_limits(
            PlanTier.PRO, PlanTierLimits.from_raw(19, 75), AccountId(admin_id)
        )
    assert SubscriptionModel.objects.filter(account_id__in=accounts, limits_revision_broadcast=0).count() == 3

    resumed = build_broadcast_tier_limits_use_case().resume_pending(STARTED_AT)

    assert resumed == 3
    rows = OutboxMessageModel.objects.filter(event_type="plan.entitlements.changed")
    assert {row.aggregate_id for row in rows} == {str(account) for account in accounts}
    assert build_broadcast_tier_limits_use_case().resume_pending(STARTED_AT) == 0
