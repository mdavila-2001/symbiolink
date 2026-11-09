import io

import pytest
from PIL import Image

from media_assets.domain.exceptions import InvalidMediaPayloadException
from media_assets.domain.models.asset_category import AssetCategory
from media_assets.infrastructure.adapters.libmagic_mime_detector import LibmagicMimeDetector
from media_assets.infrastructure.adapters.pillow_webp_converter import (
    MAX_IMAGE_PIXELS,
    PillowWebpConverter,
)
from tests.conftest import image_bytes

AVATAR = AssetCategory.AVATAR.bounds
EXIF_DESCRIPTION_TAG = 0x010E


@pytest.mark.parametrize(
    ("data", "expected"),
    [
        (image_bytes("PNG"), "image/png"),
        (image_bytes("JPEG"), "image/jpeg"),
        (image_bytes("WEBP"), "image/webp"),
        (b"<html><script>alert(1)</script></html>", "text/html"),
        (b"#!/bin/sh\nrm -rf /\n", "text/x-shellscript"),
    ],
)
def test_given_real_bytes_when_detected_then_type_comes_from_the_signature(
    data: bytes, expected: str
) -> None:
    assert LibmagicMimeDetector().detect(data) == expected


def test_given_script_renamed_as_png_when_detected_then_it_is_not_an_image() -> None:
    assert not LibmagicMimeDetector().detect(b"GIF-not-really\nalert(1)").startswith("image/")


def _decode(webp: bytes) -> Image.Image:
    return Image.open(io.BytesIO(webp))


@pytest.mark.parametrize("fmt", ["PNG", "JPEG", "WEBP"])
def test_given_any_permitted_format_when_converted_then_result_is_webp(fmt: str) -> None:
    with _decode(PillowWebpConverter().to_webp(image_bytes(fmt), AVATAR)) as result:
        assert result.format == "WEBP"


def test_given_large_image_when_converted_then_it_fits_the_bounds_keeping_aspect_ratio() -> None:
    with _decode(PillowWebpConverter().to_webp(image_bytes("PNG", (1000, 500)), AVATAR)) as result:
        assert result.size == (400, 200)


def test_given_small_image_when_converted_then_it_is_not_enlarged() -> None:
    with _decode(PillowWebpConverter().to_webp(image_bytes("PNG", (64, 48)), AVATAR)) as result:
        assert result.size == (64, 48)


def test_given_exif_metadata_when_converted_then_it_is_stripped() -> None:
    exif = Image.Exif()
    exif[EXIF_DESCRIPTION_TAG] = "GPS 17.78,-63.18"
    source = image_bytes("JPEG", exif=exif.tobytes())
    with Image.open(io.BytesIO(source)) as original:
        assert dict(original.getexif()), "the fixture must carry EXIF"
    with _decode(PillowWebpConverter().to_webp(source, AVATAR)) as result:
        assert dict(result.getexif()) == {}
        assert "exif" not in result.info


def test_given_transparent_png_when_converted_then_alpha_is_preserved() -> None:
    source = image_bytes("PNG", mode="RGBA")
    with _decode(PillowWebpConverter().to_webp(source, AVATAR)) as result:
        assert "A" in result.getbands()


@pytest.mark.parametrize("garbage", [b"not an image at all", b"\x89PNG\r\n\x1a\n" + b"\x00" * 40])
def test_given_corrupt_bytes_when_converted_then_domain_error(garbage: bytes) -> None:
    with pytest.raises(InvalidMediaPayloadException):
        PillowWebpConverter().to_webp(garbage, AVATAR)


def test_given_decompression_bomb_when_converted_then_domain_error() -> None:
    side = int(MAX_IMAGE_PIXELS**0.5) + 500  # more pixels than allowed, tiny file
    bomb = image_bytes("PNG", (side, side))
    with pytest.raises(InvalidMediaPayloadException):
        PillowWebpConverter().to_webp(bomb, AssetCategory.BANNER.bounds)
