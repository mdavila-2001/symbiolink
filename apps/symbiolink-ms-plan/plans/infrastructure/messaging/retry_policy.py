from dataclasses import dataclass
from typing import Final

from django.db import InterfaceError, OperationalError

DEFAULT_MAX_ATTEMPTS: Final[int] = 3
DEFAULT_BACKOFF_SECONDS: Final[float] = 0.5

# Errors worth retrying: the database (not the message) is the problem.
TRANSIENT_DB_ERRORS: Final = (OperationalError, InterfaceError)


@dataclass(frozen=True)
class RetryPolicy:
    max_attempts: int = DEFAULT_MAX_ATTEMPTS
    backoff_seconds: float = DEFAULT_BACKOFF_SECONDS


DEFAULT_RETRY_POLICY: Final = RetryPolicy()
