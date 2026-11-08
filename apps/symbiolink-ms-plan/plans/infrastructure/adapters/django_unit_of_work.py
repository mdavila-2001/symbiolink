from collections.abc import Iterator
from contextlib import AbstractContextManager, contextmanager

from django.db import transaction

from plans.domain.ports.unit_of_work import UnitOfWork


class DjangoUnitOfWork(UnitOfWork):
    def transaction(self) -> AbstractContextManager[None]:
        return self._atomic()

    @contextmanager
    def _atomic(self) -> Iterator[None]:
        with transaction.atomic():
            yield
