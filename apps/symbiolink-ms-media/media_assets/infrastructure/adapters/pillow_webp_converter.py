import io
import warnings
from dataclasses import dataclass

from PIL import Image, UnidentifiedImageError

from media_assets.domain.exceptions import InvalidMediaPayloadException
from media_assets.domain.models.asset_category import ImageBounds

MAX_IMAGE_PIXELS = 10_000_000
MAX_ANIMATION_FRAMES = 300
# Source pixels summed over every frame: caps the memory an animated upload can make us decode.
MAX_ANIMATION_PIXELS = 50_000_000
DEFAULT_FRAME_MS = 100
WEBP_QUALITY = 85
WEBP_METHOD = 6
Image.MAX_IMAGE_PIXELS = MAX_IMAGE_PIXELS
_DECODE_ERRORS = (
    UnidentifiedImageError,
    Image.DecompressionBombError,
    Image.DecompressionBombWarning,
    OSError,
    EOFError,
)


@dataclass(frozen=True)
class _Frames:
    images: list[Image.Image]
    durations: list[int]
    loop: int


class PillowWebpConverter:
    """Decodes, downscales and re-encodes as WebP (animated GIFs stay animated).

    Re-encoding drops EXIF and every other metadata block.
    """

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
        frames = _read_frames(source, bounds)
    out = io.BytesIO()
    first, *rest = frames.images
    options: dict[str, object] = {"format": "WEBP", "quality": WEBP_QUALITY, "method": WEBP_METHOD}
    if rest:
        options |= {"save_all": True, "append_images": rest, "duration": frames.durations}
        options["loop"] = frames.loop
    first.save(out, **options)  # type: ignore[arg-type]
    return out.getvalue()


def _read_frames(source: Image.Image, bounds: ImageBounds) -> _Frames:
    count = getattr(source, "n_frames", 1)
    _check_animation_budget(source, count)
    mode = "RGBA" if _has_alpha(source) else "RGB"
    images: list[Image.Image] = []
    durations: list[int] = []
    for index in range(count):
        source.seek(index)
        durations.append(int(source.info.get("duration", DEFAULT_FRAME_MS)))
        frame = source.convert(mode)
        frame.thumbnail((bounds.width, bounds.height), Image.Resampling.LANCZOS)
        images.append(frame)
    return _Frames(images, durations, int(source.info.get("loop", 0)))


def _check_animation_budget(source: Image.Image, count: int) -> None:
    width, height = source.size
    if count > MAX_ANIMATION_FRAMES or width * height * count > MAX_ANIMATION_PIXELS:
        raise InvalidMediaPayloadException("The animation has too many frames or pixels.")


def _has_alpha(image: Image.Image) -> bool:
    return "A" in image.getbands() or "transparency" in image.info
