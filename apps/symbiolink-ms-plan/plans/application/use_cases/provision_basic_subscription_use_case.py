import logging
from dataclasses import dataclass

from plans.application.dto.provision_basic_subscription_command import (
    ProvisionBasicSubscriptionCommand,
)
from plans.domain.models.inbox_event import InboxEvent, InboxRegistration
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.subscription import Subscription
from plans.domain.ports.plan_definition_repository import PlanDefinitionRepository
from plans.domain.ports.processed_event_repository import ProcessedEventRepository
from plans.domain.ports.subscription_repository import SubscriptionRepository
from plans.domain.ports.unit_of_work import UnitOfWork

LOGGER = logging.getLogger(__name__)


@dataclass(frozen=True)
class ProvisioningPorts:
    inbox: ProcessedEventRepository
    plan_definitions: PlanDefinitionRepository
    subscriptions: SubscriptionRepository
    unit_of_work: UnitOfWork


class ProvisionBasicSubscriptionUseCase:
    """Creates the BASICO subscription of a newly registered account, once."""

    def __init__(self, ports: ProvisioningPorts) -> None:
        self._ports = ports

    def execute(self, command: ProvisionBasicSubscriptionCommand) -> None:
        with self._ports.unit_of_work.transaction():
            if self._already_processed(command):
                LOGGER.info("Ignoring duplicate event %s", command.event_id)
                return
            self._provision(command)

    def _already_processed(self, command: ProvisionBasicSubscriptionCommand) -> bool:
        event = InboxEvent(event_id=command.event_id, event_type=command.event_type)
        return self._ports.inbox.register_if_new(event) is InboxRegistration.DUPLICATE

    def _provision(self, command: ProvisionBasicSubscriptionCommand) -> None:
        plan = self._ports.plan_definitions.get_by_tier(PlanTier.BASICO)
        subscription = Subscription.provision(command.account_id, plan, command.occurred_at)
        self._ports.subscriptions.add_if_absent(subscription)
        LOGGER.info("Provisioned %s plan for account %s", plan.tier, command.account_id)
