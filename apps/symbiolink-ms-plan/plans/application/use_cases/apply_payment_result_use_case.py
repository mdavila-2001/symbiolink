import logging
from dataclasses import dataclass
from typing import Final

from plans.application.dto.apply_payment_result_command import (
    ApplyPaymentResultCommand,
    PaymentOutcome,
)
from plans.application.dto.change_plan_command import ChangePlanCommand
from plans.application.use_cases.change_plan_use_case import ChangePlanUseCase
from plans.domain.exceptions import SubscriptionNotReadyException
from plans.domain.models.identifiers import NO_PAYMENT_ID
from plans.domain.models.inbox_event import InboxEvent, InboxRegistration
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.plan_transition import DOWNGRADE_TO_BASICO, transition_to_paid
from plans.domain.models.subscription import (
    NO_PAYMENT_OCCURRED_AT,
    MissingSubscription,
    Subscription,
)
from plans.domain.ports.processed_event_repository import ProcessedEventRepository
from plans.domain.ports.subscription_repository import SubscriptionRepository
from plans.domain.ports.unit_of_work import UnitOfWork

LOGGER = logging.getLogger(__name__)
EVENT_PAYMENT_SUCCEEDED: Final[str] = "payment.succeeded"
EVENT_PAYMENT_REFUNDED: Final[str] = "payment.refunded"
REFUNDED_PAYMENT_EVENTS: Final[frozenset[str]] = frozenset({EVENT_PAYMENT_REFUNDED})
SETTLED_PAYMENT_EVENTS: Final[frozenset[str]] = frozenset(
    {EVENT_PAYMENT_SUCCEEDED, EVENT_PAYMENT_REFUNDED}
)


@dataclass(frozen=True)
class PaymentResultPorts:
    inbox: ProcessedEventRepository
    subscriptions: SubscriptionRepository
    unit_of_work: UnitOfWork


class ApplyPaymentResultUseCase:
    """Reacts to ms-payment: a confirmed payment moves the account to the paid plan,
    a failed one leaves its paid subscription PAST_DUE once the paid month has ended (a failure
    while that month is still running changes nothing). The inbox row, the status and
    (through ChangePlanUseCase) the plan and its outbox event share one transaction."""

    def __init__(self, ports: PaymentResultPorts, change_plan: ChangePlanUseCase) -> None:
        self._ports = ports
        self._change_plan = change_plan

    def execute(self, command: ApplyPaymentResultCommand) -> None:
        with self._ports.unit_of_work.transaction():
            if self._already_processed(command):
                LOGGER.info("Ignoring duplicate event %s", command.event_id)
                return
            match self._ports.subscriptions.find_by_account_for_update(command.account_id):
                case MissingSubscription(account_id=account_id):
                    raise SubscriptionNotReadyException(account_id)
                case Subscription() as subscription:
                    self._apply(subscription, command)

    def _already_processed(self, command: ApplyPaymentResultCommand) -> bool:
        event = InboxEvent(
            event_id=command.event_id,
            event_type=command.event_type,
            payment_id=command.payment_id,
        )
        return self._ports.inbox.register_if_new(event) is InboxRegistration.DUPLICATE

    def _apply(self, subscription: Subscription, command: ApplyPaymentResultCommand) -> None:
        if command.occurred_at == NO_PAYMENT_OCCURRED_AT:
            LOGGER.warning(
                "Ignoring legacy payment event %s (%s) without occurredAt for account %s",
                command.event_id,
                command.event_type,
                subscription.account_id,
            )
            return
        if command.outcome is PaymentOutcome.SUCCEEDED:
            self._confirm(subscription, command)
        elif command.outcome is PaymentOutcome.REFUNDED:
            self._refund(subscription, command)
        else:
            self._flag_past_due(subscription, command)

    def _confirm(self, subscription: Subscription, command: ApplyPaymentResultCommand) -> None:
        if self._should_ignore_confirm(subscription, command):
            return
        if subscription.plan.tier is not command.plan:
            self._change_plan.execute(
                ChangePlanCommand(
                    command.account_id, transition_to_paid(command.plan), command.occurred_at
                )
            )
        self._save_status(
            subscription,
            subscription.settle_payment(
                command.occurred_at, command.payment_id, command.occurred_at
            ),
        )

    def _should_ignore_confirm(
        self, subscription: Subscription, command: ApplyPaymentResultCommand
    ) -> bool:
        if subscription.has_last_payment_id and subscription.last_payment_id == command.payment_id:
            # A payment pays for one month once: re-confirming it must never restart the period.
            LOGGER.info("Ignoring repeated payment.succeeded for already settled payment %s", command.payment_id)
            return True
        if self._has_payment_event(command, REFUNDED_PAYMENT_EVENTS):
            LOGGER.info("Ignoring late payment.succeeded for already refunded payment %s", command.payment_id)
            return True
        if self._is_stale_payment_for_confirm(subscription, command):
            LOGGER.info(
                "Ignoring stale payment.succeeded for payment %s (occurredAt=%s, current=%s)",
                command.payment_id, command.occurred_at, subscription.last_payment_occurred_at,
            )
            return True
        if self._is_stale_pro_while_enterprise(subscription, command):
            LOGGER.info(
                "Ignoring stale PRO payment.succeeded %s while account %s is on ENTERPRISE",
                command.payment_id, subscription.account_id,
            )
            return True
        return False

    @staticmethod
    def _is_stale_pro_while_enterprise(
        subscription: Subscription, command: ApplyPaymentResultCommand
    ) -> bool:
        return (
            subscription.plan.tier is PlanTier.ENTERPRISE
            and command.plan is PlanTier.PRO
            and subscription.has_last_payment_id
        )

    def _is_stale_payment_for_confirm(
        self, subscription: Subscription, command: ApplyPaymentResultCommand
    ) -> bool:
        if (
            subscription.has_last_event_occurred_at
            and command.occurred_at < subscription.last_event_occurred_at
        ):
            return True
        if not subscription.has_last_payment_occurred_at:
            return False
        if subscription.last_payment_id == command.payment_id:
            return False
        if command.occurred_at < subscription.last_payment_occurred_at:
            return True
        # Deterministic tie-breaker for equal occurredAt: higher paymentId UUID wins regardless of arrival order.
        return (
            command.occurred_at == subscription.last_payment_occurred_at
            and subscription.has_last_payment_id
            and str(command.payment_id) <= str(subscription.last_payment_id)
        )

    def _refund(self, subscription: Subscription, command: ApplyPaymentResultCommand) -> None:
        if self._should_ignore_refund(subscription, command):
            return
        self._change_plan.execute(
            ChangePlanCommand(command.account_id, DOWNGRADE_TO_BASICO, command.occurred_at)
        )

    def _should_ignore_refund(
        self, subscription: Subscription, command: ApplyPaymentResultCommand
    ) -> bool:
        if (
            subscription.has_last_event_occurred_at
            and command.occurred_at < subscription.last_event_occurred_at
        ):
            LOGGER.info(
                "Ignoring stale refund for payment %s (occurredAt=%s < lastEvent=%s)",
                command.payment_id, command.occurred_at, subscription.last_event_occurred_at,
            )
            return True
        return self._is_refund_target_mismatched(subscription, command)

    @staticmethod
    def _is_refund_target_mismatched(
        subscription: Subscription, command: ApplyPaymentResultCommand
    ) -> bool:
        if subscription.plan.tier is PlanTier.BASICO:
            LOGGER.info("Account %s is already on BASICO; refund is a no-op", subscription.account_id)
            return True
        if subscription.plan.tier is not command.plan:
            LOGGER.info(
                "Ignoring refund for tier %s while account %s is on %s",
                command.plan, subscription.account_id, subscription.plan.tier,
            )
            return True
        if not subscription.has_last_payment_id or subscription.last_payment_id != command.payment_id:
            LOGGER.info(
                "Ignoring refund for payment %s while account %s tracks %s",
                command.payment_id, subscription.account_id, subscription.last_payment_id,
            )
            return True
        return False

    def _flag_past_due(
        self, subscription: Subscription, command: ApplyPaymentResultCommand
    ) -> None:
        if self._should_ignore_past_due(subscription, command):
            return
        self._save_status(subscription, subscription.fail_payment(command.occurred_at))

    def _should_ignore_past_due(
        self, subscription: Subscription, command: ApplyPaymentResultCommand
    ) -> bool:
        if self._has_payment_event(command, SETTLED_PAYMENT_EVENTS):
            LOGGER.info("Ignoring late payment.failed for already settled payment %s", command.payment_id)
            return True
        if subscription.plan.tier is not command.plan:
            LOGGER.info(
                "Ignoring payment.failed for tier %s while account %s is on %s",
                command.plan, subscription.account_id, subscription.plan.tier,
            )
            return True
        if self._is_stale_payment_for_fail(subscription, command):
            LOGGER.info(
                "Ignoring stale payment.failed for payment %s (occurredAt=%s)",
                command.payment_id, command.occurred_at,
            )
            return True
        return False

    def _is_stale_payment_for_fail(
        self, subscription: Subscription, command: ApplyPaymentResultCommand
    ) -> bool:
        if (
            subscription.has_last_event_occurred_at
            and command.occurred_at <= subscription.last_event_occurred_at
        ):
            return True
        return (
            subscription.has_last_payment_occurred_at
            and subscription.last_payment_id != command.payment_id
            and command.occurred_at <= subscription.last_payment_occurred_at
        )

    def _has_payment_event(
        self, command: ApplyPaymentResultCommand, event_types: frozenset[str]
    ) -> bool:
        if command.payment_id == NO_PAYMENT_ID:
            return False
        return self._ports.inbox.has_payment_event(command.payment_id, event_types)

    def _save_status(self, before: Subscription, after: Subscription) -> None:
        if _same_lifecycle(before, after):
            LOGGER.info("Account %s stays %s", before.account_id, before.status)
            return
        self._ports.subscriptions.replace_status(after)
        LOGGER.info("Account %s is now %s", before.account_id, after.status)


def _same_lifecycle(before: Subscription, after: Subscription) -> bool:
    return (
        after.status is before.status
        and after.period == before.period
        and after.cancel_at_period_end == before.cancel_at_period_end
        and after.past_due_since == before.past_due_since
        and after.last_payment_id == before.last_payment_id
        and after.last_payment_occurred_at == before.last_payment_occurred_at
        and after.last_event_occurred_at == before.last_event_occurred_at
    )
