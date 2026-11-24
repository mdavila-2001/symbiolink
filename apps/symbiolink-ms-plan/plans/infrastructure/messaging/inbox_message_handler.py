import logging
import time
from abc import ABC, abstractmethod

from django.db import close_old_connections

from plans.domain.exceptions import PlanDomainException
from plans.infrastructure.messaging.amqp_types import AckChannel, InboundMessage
from plans.infrastructure.messaging.retry_policy import (
    DEFAULT_RETRY_POLICY,
    TRANSIENT_DB_ERRORS,
    RetryPolicy,
)

LOGGER = logging.getLogger(__name__)


class MalformedMessage(ValueError):
    """The body cannot be turned into a command; retrying will never help."""


class PoisonMessage(Exception):
    """A valid message that can never be processed (domain error or retries exhausted)."""


class InboxMessageHandler[C](ABC):
    """Decides ack or nack for one delivery; nacks never requeue, so RabbitMQ
    dead-letters them through symbiolink.events.dlx instead of looping.

    Subclasses only say how to read a body (`_parse`) and what to run (`_execute`)."""

    def __init__(self, retry_policy: RetryPolicy = DEFAULT_RETRY_POLICY) -> None:
        self._retry_policy = retry_policy

    @abstractmethod
    def _parse(self, body: bytes) -> C: ...

    @abstractmethod
    def _execute(self, command: C) -> None: ...

    def handle(self, channel: AckChannel, message: InboundMessage) -> None:
        try:
            self._process_with_retry(self._parse(message.body))
        except (MalformedMessage, PoisonMessage) as exc:
            LOGGER.warning("Dead-lettering delivery %s: %s", message.delivery_tag, exc)
            channel.basic_nack(message.delivery_tag, requeue=False)
            return
        channel.basic_ack(message.delivery_tag)

    def _process_with_retry(self, command: C) -> None:
        policy = self._retry_policy
        for attempt in range(1, policy.max_attempts + 1):
            if self._attempt(command, attempt):
                return
            if attempt < policy.max_attempts:
                time.sleep(policy.backoff_seconds * attempt)
        raise PoisonMessage(f"database kept failing after {policy.max_attempts} attempts")

    def _attempt(self, command: C, attempt: int) -> bool:
        try:
            self._execute(command)
        except TRANSIENT_DB_ERRORS as exc:
            LOGGER.warning("Transient database error on attempt %s: %s", attempt, exc)
            close_old_connections()
            return False
        except PlanDomainException as exc:
            raise PoisonMessage(str(exc)) from exc
        return True
