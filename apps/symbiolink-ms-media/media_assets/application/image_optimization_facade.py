from media_assets.domain.exceptions import InvalidMediaPayloadException
from media_assets.domain.models.allowed_mime_type import AllowedMimeType
from media_assets.domain.models.asset_category import AssetCategory
from media_assets.domain.ports.image_converter import ImageConverter
from media_assets.domain.ports.mime_detector import MimeDetector

MAGIC_HEAD_BYTES = 2048


class ImageOptimizationFacade:
    """Inspects the real type first, then optimises: nothing is decoded before it passes."""

    def __init__(self, detector: MimeDetector, converter: ImageConverter) -> None:
        self._detector = detector
        self._converter = converter

    def optimize(self, content: bytes, category: AssetCategory) -> bytes:
        if not content:
            raise InvalidMediaPayloadException("The upload is empty.")
        AllowedMimeType.from_detected(self._detector.detect(content[:MAGIC_HEAD_BYTES]))
        return self._converter.to_webp(content, category.bounds)
