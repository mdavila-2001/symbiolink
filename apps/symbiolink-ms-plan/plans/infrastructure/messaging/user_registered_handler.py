import logging
import time

from django.db import close_old_connections

from plans.application.dto.provision_basic_subscription_command import (
    ProvisionBasicSubscriptionCommand,
)
from plans.application.use_cases.provision_basic_subscription_use_case import (
    ProvisionBasicSubscriptionUseCase,
)
from plans.domain.exceptions import PlanDomainException
from plans.infrastructure.messaging.amqp_types import AckChannel, InboundMessage
from plans.infrastructure.messaging.retry_policy import (
    DEFAULT_RETRY_POLICY,
    TRANSIENT_DB_ERRORS,
    RetryPolicy,
)
from plans.infrastructure.messaging.user_registered_message import (
    MalformedUserRegisteredMessage,
    parse_user_registered,
)

LOGGER = logging.getLogger(__name__)


class PoisonMessage(Exception):
    """A valid message that can never be processed (domain error or retries exhausted)."""


class UserRegisteredMessageHandler:
    """Decides ack or nack for one delivery; nacks never requeue, so RabbitMQ
    dead-letters them through symbiolink.events.dlx instead of looping."""

    def __init__(
        self,
        use_case: ProvisionBasicSubscriptionUseCase,
        retry_policy: RetryPolicy = DEFAULT_RETRY_POLICY,
    ) -> None:
        self._use_case = use_case
        self._retry_policy = retry_policy

    def handle(self, channel: AckChannel, message: InboundMessage) -> None:
        try:
            self._process_with_retry(parse_user_registered(message.body))
        except (MalformedUserRegisteredMessage, PoisonMessage) as exc:
            LOGGER.warning("Dead-lettering delivery %s: %s", message.delivery_tag, exc)
            channel.basic_nack(message.delivery_tag, requeue=False)
            return
        channel.basic_ack(message.delivery_tag)

    def _process_with_retry(self, command: ProvisionBasicSubscriptionCommand) -> None:
        policy = self._retry_policy
        for attempt in range(1, policy.max_attempts + 1):
            if self._attempt(command, attempt):
                return
            if attempt < policy.max_attempts:
                time.sleep(policy.backoff_seconds * attempt)
        raise PoisonMessage(f"database kept failing after {policy.max_attempts} attempts")

    def _attempt(self, command: ProvisionBasicSubscriptionCommand, attempt: int) -> bool:
        try:
            self._use_case.execute(command)
        except TRANSIENT_DB_ERRORS as exc:
            LOGGER.warning("Transient database error on attempt %s: %s", attempt, exc)
            close_old_connections()
            return False
        except PlanDomainException as exc:
            raise PoisonMessage(str(exc)) from exc
        return True
