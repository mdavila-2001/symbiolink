from typing import Protocol


class MimeDetector(Protocol):
    def detect(self, head: bytes) -> str:
        """Real MIME type from the leading bytes (magic number), never from the client."""
        ...
