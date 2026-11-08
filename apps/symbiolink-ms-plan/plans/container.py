"""Composition root: the only place that wires concrete adapters to use cases."""

from django.conf import settings

from plans.application.use_cases.change_plan_use_case import ChangePlanPorts, ChangePlanUseCase
from plans.application.use_cases.get_account_plan_use_case import GetAccountPlanUseCase
from plans.application.use_cases.provision_basic_subscription_use_case import (
    ProvisionBasicSubscriptionUseCase,
    ProvisioningPorts,
)
from plans.application.use_cases.relay_outbox_use_case import RelayOutboxPorts, RelayOutboxUseCase
from plans.domain.ports.event_publisher import EventPublisher
from plans.domain.strategies.plan_strategy_registry import PlanStrategyRegistry
from plans.infrastructure.adapters.django_outbox_repository import DjangoOutboxRepository
from plans.infrastructure.adapters.django_plan_definition_repository import (
    DjangoPlanDefinitionRepository,
)
from plans.infrastructure.adapters.django_processed_event_repository import (
    DjangoProcessedEventRepository,
)
from plans.infrastructure.adapters.django_subscription_repository import (
    DjangoSubscriptionRepository,
)
from plans.infrastructure.adapters.django_unit_of_work import DjangoUnitOfWork
from plans.infrastructure.messaging.amqp_event_publisher import (
    AmqpEventPublisher,
    AmqpPublisherSettings,
)
from plans.infrastructure.messaging.outbox_relay_worker import OutboxRelayWorker
from plans.infrastructure.messaging.user_registered_handler import (
    UserRegisteredMessageHandler,
)
from plans.infrastructure.messaging.user_registered_inbox_consumer import (
    AmqpConsumerSettings,
    UserRegisteredInboxConsumer,
)


def build_get_account_plan_use_case() -> GetAccountPlanUseCase:
    return GetAccountPlanUseCase(
        DjangoSubscriptionRepository(), PlanStrategyRegistry.with_defaults()
    )


def build_change_plan_use_case() -> ChangePlanUseCase:
    return ChangePlanUseCase(
        ChangePlanPorts(
            subscriptions=DjangoSubscriptionRepository(),
            plan_definitions=DjangoPlanDefinitionRepository(),
            outbox=DjangoOutboxRepository(),
            unit_of_work=DjangoUnitOfWork(),
        )
    )


def build_provision_basic_subscription_use_case() -> ProvisionBasicSubscriptionUseCase:
    return ProvisionBasicSubscriptionUseCase(
        ProvisioningPorts(
            inbox=DjangoProcessedEventRepository(),
            plan_definitions=DjangoPlanDefinitionRepository(),
            subscriptions=DjangoSubscriptionRepository(),
            unit_of_work=DjangoUnitOfWork(),
        )
    )


def build_user_registered_consumer() -> UserRegisteredInboxConsumer:
    consumer_settings = AmqpConsumerSettings(
        amqp_url=settings.AMQP_URL,
        queue_name=settings.RABBITMQ_QUEUE_USER_REGISTERED,
    )
    handler = UserRegisteredMessageHandler(build_provision_basic_subscription_use_case())
    return UserRegisteredInboxConsumer(consumer_settings, handler)


def build_amqp_event_publisher() -> AmqpEventPublisher:
    return AmqpEventPublisher(
        AmqpPublisherSettings(amqp_url=settings.AMQP_URL, exchange=settings.RABBITMQ_EXCHANGE)
    )


def build_outbox_relay_worker(publisher: EventPublisher) -> OutboxRelayWorker:
    ports = RelayOutboxPorts(DjangoOutboxRepository(), publisher, DjangoUnitOfWork())
    return OutboxRelayWorker(
        RelayOutboxUseCase(ports, settings.OUTBOX_BATCH_SIZE), settings.OUTBOX_POLL_SECONDS
    )
