import hashlib
from dataclasses import dataclass
from typing import Protocol

from media_assets.domain.exceptions import PayloadTooLargeException
from media_assets.domain.models.content_hash import ContentHash

CHUNK_SIZE_BYTES = 64 * 1024


class ByteSource(Protocol):
    """Anything readable in chunks: a file, a BytesIO or a framework's uploaded file."""

    def read(self, size: int, /) -> bytes: ...


@dataclass(frozen=True)
class UploadedPayload:
    content: bytes
    digest: ContentHash


def read_payload(stream: ByteSource, max_bytes: int) -> UploadedPayload:
    """Reads in 64 KB chunks, hashing as it goes, and stops as soon as the limit is crossed."""
    hasher = hashlib.sha256()
    content = bytearray()
    while chunk := stream.read(CHUNK_SIZE_BYTES):
        content.extend(chunk)
        if len(content) > max_bytes:
            raise PayloadTooLargeException(max_bytes)
        hasher.update(chunk)
    return UploadedPayload(bytes(content), ContentHash(hasher.hexdigest()))
