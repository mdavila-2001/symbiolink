from __future__ import annotations

from enum import StrEnum

from media_assets.domain.exceptions import InvalidMediaPayloadException


class AllowedMimeType(StrEnum):
    """The only real (magic number) types accepted for processing."""

    JPEG = "image/jpeg"
    PNG = "image/png"
    GIF = "image/gif"
    WEBP = "image/webp"

    @classmethod
    def from_detected(cls, detected: str) -> AllowedMimeType:
        try:
            return cls(detected)
        except ValueError:
            raise InvalidMediaPayloadException(
                f"MIME type '{detected}' is not permitted. Only WebP, JPEG, PNG and GIF are allowed."
            ) from None
