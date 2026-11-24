import logging
import time
from collections.abc import Callable

from django.db import close_old_connections

from plans.application.use_cases.relay_outbox_use_case import RelayOutboxUseCase
from plans.infrastructure.messaging.retry_policy import TRANSIENT_DB_ERRORS

LOGGER = logging.getLogger(__name__)


class OutboxRelayWorker:
    """Polls the outbox: drains it while there is work and sleeps when it is empty."""

    def __init__(
        self,
        use_case: RelayOutboxUseCase,
        poll_seconds: float,
        sleep: Callable[[float], None] = time.sleep,
    ) -> None:
        self._use_case = use_case
        self._poll_seconds = poll_seconds
        self._sleep = sleep

    def run(self, should_stop: Callable[[], bool]) -> None:
        while not should_stop():
            if self._relay_once() == 0:
                self._sleep(self._poll_seconds)

    def _relay_once(self) -> int:
        try:
            return self._use_case.execute()
        except TRANSIENT_DB_ERRORS as exc:
            LOGGER.warning("Outbox relay could not reach the database: %s", exc)
            close_old_connections()
            return 0
