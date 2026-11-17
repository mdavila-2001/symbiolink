import logging
import time
from collections.abc import Callable

from django.db import close_old_connections

from plans.application.use_cases.expire_subscriptions_use_case import ExpireSubscriptionsUseCase
from plans.infrastructure.messaging.retry_policy import TRANSIENT_DB_ERRORS

LOGGER = logging.getLogger(__name__)


class SubscriptionExpiryWorker:
    """Periodically expires overdue PAST_DUE or period-ended canceled subscriptions."""

    def __init__(
        self,
        use_case: ExpireSubscriptionsUseCase,
        poll_seconds: float,
        sleep: Callable[[float], None] = time.sleep,
    ) -> None:
        self._use_case = use_case
        self._poll_seconds = poll_seconds
        self._sleep = sleep

    def run(self, should_stop: Callable[[], bool]) -> None:
        while not should_stop():
            self._expire_once()
            self._sleep(self._poll_seconds)

    def _expire_once(self) -> int:
        try:
            return self._use_case.execute()
        except TRANSIENT_DB_ERRORS as exc:
            LOGGER.warning("Subscription expiry worker could not reach the database: %s", exc)
            close_old_connections()
            return 0
