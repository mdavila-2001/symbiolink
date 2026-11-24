import logging
from dataclasses import dataclass

from plans.application.dto.cancel_subscription_command import CancelSubscriptionCommand
from plans.domain.exceptions import SubscriptionNotReadyException
from plans.domain.models.subscription import MissingSubscription, Subscription
from plans.domain.ports.subscription_repository import SubscriptionRepository
from plans.domain.ports.unit_of_work import UnitOfWork

LOGGER = logging.getLogger(__name__)


@dataclass(frozen=True)
class CancelSubscriptionPorts:
    subscriptions: SubscriptionRepository
    unit_of_work: UnitOfWork


class CancelSubscriptionUseCase:
    """Marks a paid subscription to cancel at the end of its current billing period.

    Idempotent: if already marked, nothing is written and no event is emitted.
    If the account is on BASICO, raises InvalidPlanTransitionException (409).
    """

    def __init__(self, ports: CancelSubscriptionPorts) -> None:
        self._ports = ports

    def execute(self, command: CancelSubscriptionCommand) -> None:
        with self._ports.unit_of_work.transaction():
            match self._ports.subscriptions.find_by_account_for_update(command.account_id):
                case MissingSubscription(account_id=account_id):
                    raise SubscriptionNotReadyException(account_id)
                case Subscription() as subscription:
                    self._cancel(subscription)

    def _cancel(self, subscription: Subscription) -> None:
        canceled = subscription.mark_cancel_at_period_end()
        if subscription.cancel_at_period_end:
            LOGGER.info("Account %s already marked to cancel at period end", subscription.account_id)
            return
        self._ports.subscriptions.replace_status(canceled)
        LOGGER.info("Account %s marked to cancel at period end", subscription.account_id)
