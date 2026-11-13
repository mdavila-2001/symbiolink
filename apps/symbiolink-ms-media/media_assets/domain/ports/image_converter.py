from typing import Protocol

from media_assets.domain.models.asset_category import ImageBounds


class ImageConverter(Protocol):
    def to_webp(self, raw: bytes, bounds: ImageBounds) -> bytes:
        """Sanitised (no metadata), downscaled WebP; raises InvalidMediaPayloadException."""
        ...
