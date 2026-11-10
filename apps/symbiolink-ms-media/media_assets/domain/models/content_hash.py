import re
from dataclasses import dataclass

SHA256_HEX_PATTERN = re.compile(r"[0-9a-f]{64}")


@dataclass(frozen=True)
class ContentHash:
    """SHA-256 digest of the uploaded bytes, as 64 lowercase hex characters."""

    value: str

    def __post_init__(self) -> None:
        if SHA256_HEX_PATTERN.fullmatch(self.value) is None:
            raise ValueError("A content hash must be 64 lowercase hexadecimal characters.")
