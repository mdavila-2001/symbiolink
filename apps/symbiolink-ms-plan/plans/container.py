"""Composition root: the only place that wires concrete adapters to use cases."""

from django.conf import settings

from plans.application.use_cases.apply_payment_result_use_case import (
    ApplyPaymentResultUseCase,
    PaymentResultPorts,
)
from plans.application.use_cases.assign_account_plan_use_case import (
    AssignAccountPlanPorts,
    AssignAccountPlanUseCase,
)
from plans.application.use_cases.cancel_subscription_use_case import (
    CancelSubscriptionPorts,
    CancelSubscriptionUseCase,
)
from plans.application.use_cases.broadcast_tier_limits_use_case import (
    BroadcastLimitsPorts,
    BroadcastTierLimitsUseCase,
)
from plans.application.use_cases.change_plan_use_case import ChangePlanPorts, ChangePlanUseCase
from plans.application.use_cases.expire_subscriptions_use_case import (
    ExpireSubscriptionsPorts,
    ExpireSubscriptionsUseCase,
)
from plans.application.use_cases.get_account_plan_use_case import GetAccountPlanUseCase
from plans.application.use_cases.list_account_plans_use_case import ListAccountPlansUseCase
from plans.application.use_cases.list_plan_definitions_use_case import ListPlanDefinitionsUseCase
from plans.application.use_cases.provision_basic_subscription_use_case import (
    ProvisionBasicSubscriptionUseCase,
    ProvisioningPorts,
)
from plans.application.use_cases.relay_outbox_use_case import RelayOutboxPorts, RelayOutboxUseCase
from plans.application.use_cases.update_plan_limits_use_case import (
    UpdatePlanLimitsPorts,
    UpdatePlanLimitsUseCase,
)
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
from plans.infrastructure.messaging.subscription_expiry_worker import SubscriptionExpiryWorker
from plans.infrastructure.messaging.inbox_queue_consumer import (
    AmqpConsumerSettings,
    InboxQueueConsumer,
)
from plans.infrastructure.messaging.payment_result_handler import PaymentResultMessageHandler
from plans.infrastructure.messaging.user_registered_handler import (
    UserRegisteredMessageHandler,
)


def build_get_account_plan_use_case() -> GetAccountPlanUseCase:
    return GetAccountPlanUseCase(
        DjangoSubscriptionRepository(),
        PlanStrategyRegistry.with_defaults(),
        DjangoPlanDefinitionRepository(),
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


def build_apply_payment_result_use_case() -> ApplyPaymentResultUseCase:
    return ApplyPaymentResultUseCase(
        PaymentResultPorts(
            inbox=DjangoProcessedEventRepository(),
            subscriptions=DjangoSubscriptionRepository(),
            unit_of_work=DjangoUnitOfWork(),
        ),
        build_change_plan_use_case(),
    )


def build_user_registered_consumer() -> InboxQueueConsumer:
    consumer_settings = AmqpConsumerSettings(
        amqp_url=settings.AMQP_URL,
        queue_name=settings.RABBITMQ_QUEUE_USER_REGISTERED,
    )
    handler = UserRegisteredMessageHandler(build_provision_basic_subscription_use_case())
    return InboxQueueConsumer(consumer_settings, handler)


def build_payment_result_consumer() -> InboxQueueConsumer:
    consumer_settings = AmqpConsumerSettings(
        amqp_url=settings.AMQP_URL,
        queue_name=settings.RABBITMQ_QUEUE_PAYMENT_RESULT,
    )
    handler = PaymentResultMessageHandler(build_apply_payment_result_use_case())
    return InboxQueueConsumer(consumer_settings, handler)


def build_amqp_event_publisher() -> AmqpEventPublisher:
    return AmqpEventPublisher(
        AmqpPublisherSettings(amqp_url=settings.AMQP_URL, exchange=settings.RABBITMQ_EXCHANGE)
    )


def build_outbox_relay_worker(publisher: EventPublisher) -> OutboxRelayWorker:
    ports = RelayOutboxPorts(DjangoOutboxRepository(), publisher, DjangoUnitOfWork())
    return OutboxRelayWorker(
        RelayOutboxUseCase(ports, settings.OUTBOX_BATCH_SIZE), settings.OUTBOX_POLL_SECONDS
    )


def build_cancel_subscription_use_case() -> CancelSubscriptionUseCase:
    return CancelSubscriptionUseCase(
        CancelSubscriptionPorts(
            subscriptions=DjangoSubscriptionRepository(),
            unit_of_work=DjangoUnitOfWork(),
        )
    )


def build_expire_subscriptions_use_case() -> ExpireSubscriptionsUseCase:
    return ExpireSubscriptionsUseCase(
        ExpireSubscriptionsPorts(
            subscriptions=DjangoSubscriptionRepository(),
            unit_of_work=DjangoUnitOfWork(),
        ),
        build_change_plan_use_case(),
        grace_period_days=settings.PAST_DUE_GRACE_DAYS,
    )


def build_broadcast_tier_limits_use_case() -> BroadcastTierLimitsUseCase:
    return BroadcastTierLimitsUseCase(
        BroadcastLimitsPorts(
            plan_definitions=DjangoPlanDefinitionRepository(),
            subscriptions=DjangoSubscriptionRepository(),
            outbox=DjangoOutboxRepository(),
            unit_of_work=DjangoUnitOfWork(),
        ),
        PlanStrategyRegistry.with_defaults(),
    )


def build_subscription_expiry_worker() -> SubscriptionExpiryWorker:
    return SubscriptionExpiryWorker(
        build_expire_subscriptions_use_case(),
        build_broadcast_tier_limits_use_case(),
        settings.EXPIRY_POLL_SECONDS,
    )


def build_update_plan_limits_use_case() -> UpdatePlanLimitsUseCase:
    return UpdatePlanLimitsUseCase(
        UpdatePlanLimitsPorts(
            plan_definitions=DjangoPlanDefinitionRepository(),
            unit_of_work=DjangoUnitOfWork(),
            broadcast=build_broadcast_tier_limits_use_case(),
        )
    )


def build_list_plan_definitions_use_case() -> ListPlanDefinitionsUseCase:
    return ListPlanDefinitionsUseCase(
        DjangoPlanDefinitionRepository(),
        PlanStrategyRegistry.with_defaults(),
    )


def build_list_account_plans_use_case() -> ListAccountPlansUseCase:
    return ListAccountPlansUseCase(DjangoSubscriptionRepository())


def build_assign_account_plan_use_case() -> AssignAccountPlanUseCase:
    return AssignAccountPlanUseCase(
        AssignAccountPlanPorts(
            subscriptions=DjangoSubscriptionRepository(),
            plan_definitions=DjangoPlanDefinitionRepository(),
            outbox=DjangoOutboxRepository(),
            unit_of_work=DjangoUnitOfWork(),
        )
    )
