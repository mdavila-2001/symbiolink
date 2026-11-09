import io
import warnings

from PIL import Image, UnidentifiedImageError

from media_assets.domain.exceptions import InvalidMediaPayloadException
from media_assets.domain.models.asset_category import ImageBounds

MAX_IMAGE_PIXELS = 10_000_000
WEBP_QUALITY = 85
WEBP_METHOD = 6
Image.MAX_IMAGE_PIXELS = MAX_IMAGE_PIXELS
_DECODE_ERRORS = (
    UnidentifiedImageError,
    Image.DecompressionBombError,
    Image.DecompressionBombWarning,
    OSError,
)


class PillowWebpConverter:
    """Decodes, downscales and re-encodes as WebP; re-encoding drops EXIF and other metadata."""

    def to_webp(self, raw: bytes, bounds: ImageBounds) -> bytes:
        try:
            with warnings.catch_warnings():
                # Between 1x and 2x the pixel limit Pillow only warns: treat it as a bomb too.
                warnings.simplefilter("error", Image.DecompressionBombWarning)
                return _encode(raw, bounds)
        except _DECODE_ERRORS as error:
            raise InvalidMediaPayloadException("The image could not be decoded safely.") from error


def _encode(raw: bytes, bounds: ImageBounds) -> bytes:
    with Image.open(io.BytesIO(raw)) as source:
        image = source.convert("RGBA" if _has_alpha(source) else "RGB")
    image.thumbnail((bounds.width, bounds.height), Image.Resampling.LANCZOS)
    out = io.BytesIO()
    image.save(out, format="WEBP", quality=WEBP_QUALITY, method=WEBP_METHOD)
    return out.getvalue()


def _has_alpha(image: Image.Image) -> bool:
    return "A" in image.getbands() or "transparency" in image.info
