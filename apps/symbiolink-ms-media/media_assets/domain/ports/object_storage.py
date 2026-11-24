from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True)
class StoredObject:
    data: bytes
    content_type: str


class ObjectStorage(Protocol):
    @property
    def bucket(self) -> str: ...

    def put(self, key: str, data: bytes, content_type: str) -> None:
        """Idempotent: writing the same key again replaces the same object."""
        ...

    def get(self, key: str) -> StoredObject:
        """Raises StoredImageNotFoundException when the key does not exist."""
        ...

    def presigned_url(self, key: str) -> str:
        """Temporary download URL (at most 15 minutes); the bucket is never public."""
        ...
