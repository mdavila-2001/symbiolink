from abc import ABC, abstractmethod
from contextlib import AbstractContextManager


class UnitOfWork(ABC):
    @abstractmethod
    def transaction(self) -> AbstractContextManager[None]: ...
