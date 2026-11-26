from collections.abc import Iterator
from dataclasses import replace
from contextlib import AbstractContextManager, contextmanager
from datetime import UTC, datetime
from decimal import Decimal
from uuid import UUID

from plans.domain.exceptions import PlanDefinitionNotFoundException
from plans.domain.models.identifiers import (
    NO_PAYMENT_ID,
    AccountId,
    EventId,
    PaymentId,
    PlanDefinitionId,
)
from plans.domain.models.inbox_event import InboxEvent, InboxRegistration
from plans.domain.models.limits_change import LimitsChange
from plans.domain.models.plan_definition import PlanDefinition
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.plan_tier_limits import (
    DEFAULT_TIER_LIMITS,
    PlanTierLimits,
    PreserveCustomTemplatesLimit,
    TierLimitsResult,
)
from plans.domain.models.subscription import (
    DEFAULT_GRACE_PERIOD_DAYS,
    NOT_PAST_DUE,
    MissingSubscription,
    Subscription,
    SubscriptionLookup,
)
from plans.domain.ports.plan_definition_repository import PlanDefinitionRepository
from plans.domain.ports.processed_event_repository import ProcessedEventRepository
from plans.domain.ports.subscription_repository import (
    BATCH_START_ACCOUNT_ID,
    DEFAULT_ACCOUNT_BATCH_LIMIT,
    SubscriptionRepository,
)
from plans.domain.ports.unit_of_work import UnitOfWork

STARTED_AT = datetime(2026, 11, 1, 12, 0, tzinfo=UTC)
BASICO_PLAN = PlanDefinition(
    id=PlanDefinitionId(UUID("11111111-1111-1111-1111-111111111111")),
    tier=PlanTier.BASICO,
    name="Plan Básico",
    price=Decimal("0.00"),
    currency="USD",
)
PRO_PLAN = PlanDefinition(
    id=PlanDefinitionId(UUID("22222222-2222-2222-2222-222222222222")),
    tier=PlanTier.PRO,
    name="Plan Profesional",
    price=Decimal("9.99"),
    currency="USD",
)
ULTRA_PLAN = PlanDefinition(
    id=PlanDefinitionId(UUID("33333333-3333-3333-3333-333333333333")),
    tier=PlanTier.ULTRA,
    name="Plan Ultra",
    price=Decimal("29.99"),
    currency="USD",
)


class InMemoryProcessedEventRepository(ProcessedEventRepository):
    def __init__(self) -> None:
        self.event_ids: set[EventId] = set()
        self.payment_events: set[tuple[PaymentId, str]] = set()

    def register_if_new(self, event: InboxEvent) -> InboxRegistration:
        if event.event_id in self.event_ids:
            return InboxRegistration.DUPLICATE
        self.event_ids.add(event.event_id)
        if event.payment_id != NO_PAYMENT_ID:
            self.payment_events.add((event.payment_id, event.event_type))
        return InboxRegistration.REGISTERED

    def has_payment_event(self, payment_id: PaymentId, event_types: frozenset[str]) -> bool:
        if payment_id == NO_PAYMENT_ID:
            return False
        return any((payment_id, event_type) in self.payment_events for event_type in event_types)


class InMemorySubscriptionRepository(SubscriptionRepository):
    def __init__(self) -> None:
        self.by_account: dict[AccountId, Subscription] = {}
        self.limits_broadcast: dict[AccountId, int] = {}

    def find_by_account(self, account_id: AccountId) -> SubscriptionLookup:
        found = self.by_account.get(account_id)
        return MissingSubscription(account_id) if found is None else found

    def find_by_accounts(self, account_ids: list[AccountId]) -> list[Subscription]:
        return [self.by_account[a] for a in account_ids if a in self.by_account]

    def find_by_account_for_update(self, account_id: AccountId) -> SubscriptionLookup:
        return self.find_by_account(account_id)

    def add_if_absent(self, subscription: Subscription) -> None:
        self.by_account.setdefault(subscription.account_id, subscription)

    def replace_plan(self, subscription: Subscription) -> None:
        self.by_account[subscription.account_id] = subscription

    def replace_status(self, subscription: Subscription) -> None:
        # Like the SQL adapter: lifecycle and period columns change, never the plan.
        stored = self.by_account[subscription.account_id]
        self.by_account[subscription.account_id] = replace(
            stored,
            status=subscription.status,
            period=subscription.period,
            cancel_at_period_end=subscription.cancel_at_period_end,
            past_due_since=subscription.past_due_since,
            last_payment_id=subscription.last_payment_id,
            last_payment_occurred_at=subscription.last_payment_occurred_at,
            last_event_occurred_at=subscription.last_event_occurred_at,
        )

    def list_expiry_candidates(
        self,
        now: datetime = NOT_PAST_DUE,
        grace_period_days: int = DEFAULT_GRACE_PERIOD_DAYS,
    ) -> list[AccountId]:
        return [
            sub.account_id
            for sub in self.by_account.values()
            if sub.plan.tier is not PlanTier.BASICO
            and (sub.is_expired_at(now, grace_period_days) or sub.is_due_at(now))
        ]

    def list_pending_limits_broadcast(
        self, tier: PlanTier, revision: int, limit: int = DEFAULT_ACCOUNT_BATCH_LIMIT
    ) -> list[AccountId]:
        pending = sorted(
            sub.account_id
            for sub in self.by_account.values()
            if sub.plan.tier is tier and self.limits_broadcast.get(sub.account_id, 0) < revision
        )
        return pending[:limit]

    def claim_limits_broadcast(self, account_id: AccountId, revision: int) -> bool:
        if self.limits_broadcast.get(account_id, 0) >= revision:
            return False
        self.limits_broadcast[account_id] = revision
        return True

    def list_account_ids_by_tier(
        self,
        tier: PlanTier,
        after_account_id: AccountId = BATCH_START_ACCOUNT_ID,
        limit: int = DEFAULT_ACCOUNT_BATCH_LIMIT,
    ) -> list[AccountId]:
        matching = sorted(
            sub.account_id
            for sub in self.by_account.values()
            if sub.plan.tier is tier and sub.account_id > after_account_id
        )
        return matching[:limit]


class InMemoryPlanDefinitionRepository(PlanDefinitionRepository):
    def __init__(self, *plans: PlanDefinition) -> None:
        self.by_tier = {plan.tier: plan for plan in plans or (BASICO_PLAN, PRO_PLAN)}
        self.limits_by_tier: dict[PlanTier, PlanTierLimits] = {}
        self.revisions: dict[PlanTier, int] = {}
        self.audit: list[tuple[PlanTier, int, AccountId]] = []

    def list_all(self) -> tuple[PlanDefinition, ...]:
        return tuple(sorted(self.by_tier.values(), key=lambda plan: (plan.price, plan.tier.value)))

    def get_by_tier(self, tier: PlanTier) -> PlanDefinition:
        try:
            return self.by_tier[tier]
        except KeyError as exc:
            raise PlanDefinitionNotFoundException(tier) from exc

    def get_limits(self, tier: PlanTier) -> TierLimitsResult:
        return self.limits_by_tier.get(tier, DEFAULT_TIER_LIMITS)

    def update_limits(
        self, tier: PlanTier, limits: PlanTierLimits, admin_account_id: AccountId
    ) -> LimitsChange:
        plan = self.get_by_tier(tier)
        revision = self.revisions.get(tier, 0)
        previous = self.limits_by_tier.get(tier)
        resolved = (
            replace(limits, max_custom_templates=previous.max_custom_templates)
            if previous is not None and isinstance(limits.max_custom_templates, PreserveCustomTemplatesLimit)
            else limits
        )
        if previous == resolved:
            return LimitsChange(plan, revision, changed=False)
        self.limits_by_tier[tier] = resolved
        self.revisions[tier] = revision + 1
        self.audit.append((tier, revision + 1, admin_account_id))
        return LimitsChange(plan, revision + 1, changed=True)

    def get_limits_revision(self, tier: PlanTier) -> int:
        return self.revisions.get(tier, 0)


class RecordingUnitOfWork(UnitOfWork):
    def __init__(self) -> None:
        self.entered = 0
        self.exited = 0

    def transaction(self) -> AbstractContextManager[None]:
        return self._scope()

    @contextmanager
    def _scope(self) -> Iterator[None]:
        self.entered += 1
        try:
            yield
        finally:
            self.exited += 1
