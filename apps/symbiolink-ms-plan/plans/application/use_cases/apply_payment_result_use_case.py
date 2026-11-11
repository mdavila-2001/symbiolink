import logging
from dataclasses import dataclass

from plans.application.dto.apply_payment_result_command import (
    ApplyPaymentResultCommand,
    PaymentOutcome,
)
from plans.application.dto.change_plan_command import ChangePlanCommand
from plans.application.use_cases.change_plan_use_case import ChangePlanUseCase
from plans.domain.exceptions import SubscriptionNotReadyException
from plans.domain.models.inbox_event import InboxEvent, InboxRegistration
from plans.domain.models.plan_transition import transition_to_paid
from plans.domain.models.subscription import MissingSubscription, Subscription
from plans.domain.ports.processed_event_repository import ProcessedEventRepository
from plans.domain.ports.subscription_repository import SubscriptionRepository
from plans.domain.ports.unit_of_work import UnitOfWork

LOGGER = logging.getLogger(__name__)


@dataclass(frozen=True)
class PaymentResultPorts:
    inbox: ProcessedEventRepository
    subscriptions: SubscriptionRepository
    unit_of_work: UnitOfWork


class ApplyPaymentResultUseCase:
    """Reacts to ms-payment: a confirmed payment moves the account to the paid plan,
    a failed one leaves its paid subscription PAST_DUE. The inbox row, the status and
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
        event = InboxEvent(event_id=command.event_id, event_type=command.event_type)
        return self._ports.inbox.register_if_new(event) is InboxRegistration.DUPLICATE

    def _apply(self, subscription: Subscription, command: ApplyPaymentResultCommand) -> None:
        if command.outcome is PaymentOutcome.SUCCEEDED:
            self._confirm(subscription, command)
        else:
            self._flag_past_due(subscription)

    def _confirm(self, subscription: Subscription, command: ApplyPaymentResultCommand) -> None:
        if subscription.plan.tier is not command.plan:
            self._change_plan.execute(
                ChangePlanCommand(
                    command.account_id, transition_to_paid(command.plan), command.occurred_at
                )
            )
        self._save_status(subscription, subscription.settle_payment())

    def _flag_past_due(self, subscription: Subscription) -> None:
        self._save_status(subscription, subscription.fail_payment())

    def _save_status(self, before: Subscription, after: Subscription) -> None:
        if after.status is before.status:
            LOGGER.info("Account %s stays %s", before.account_id, before.status)
            return
        self._ports.subscriptions.replace_status(after)
        LOGGER.info("Account %s is now %s", before.account_id, after.status)
