"""Composition root: the only place that wires concrete adapters to use cases."""

from django.conf import settings

from plans.application.use_cases.get_account_plan_use_case import GetAccountPlanUseCase
from plans.application.use_cases.provision_basic_subscription_use_case import (
    ProvisionBasicSubscriptionUseCase,
    ProvisioningPorts,
)
from plans.domain.strategies.plan_strategy_registry import PlanStrategyRegistry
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
