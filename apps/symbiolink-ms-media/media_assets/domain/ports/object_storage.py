from typing import Protocol


class ObjectStorage(Protocol):
    @property
    def bucket(self) -> str: ...

    def put(self, key: str, data: bytes, content_type: str) -> None:
        """Idempotent: writing the same key again replaces the same object."""
        ...
