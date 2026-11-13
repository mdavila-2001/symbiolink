import pytest

from media_assets.application.image_optimization_facade import MAGIC_HEAD_BYTES, ImageOptimizationFacade
from media_assets.domain.exceptions import InvalidMediaPayloadException
from media_assets.domain.models.asset_category import AssetCategory
from tests.fakes.media import WEBP_OUTPUT, FakeImageConverter, FakeMimeDetector


def test_given_permitted_type_when_optimized_then_converter_gets_the_category_bounds() -> None:
    converter = FakeImageConverter()
    facade = ImageOptimizationFacade(FakeMimeDetector("image/png"), converter)
    assert facade.optimize(b"png-bytes", AssetCategory.BANNER) == WEBP_OUTPUT
    assert converter.calls == [(b"png-bytes", AssetCategory.BANNER.bounds)]


@pytest.mark.parametrize("detected", ["text/html", "application/x-sh", "image/svg+xml", "image/bmp"])
def test_given_spoofed_or_unlisted_type_when_optimized_then_rejected_before_decoding(
    detected: str,
) -> None:
    converter = FakeImageConverter()
    facade = ImageOptimizationFacade(FakeMimeDetector(detected), converter)
    with pytest.raises(InvalidMediaPayloadException):
        facade.optimize(b"<script>", AssetCategory.AVATAR)
    assert converter.calls == []


def test_given_gif_when_optimized_then_it_is_accepted() -> None:
    converter = FakeImageConverter()
    ImageOptimizationFacade(FakeMimeDetector("image/gif"), converter).optimize(
        b"gif", AssetCategory.AVATAR
    )
    assert len(converter.calls) == 1


def test_given_empty_upload_when_optimized_then_rejected() -> None:
    facade = ImageOptimizationFacade(FakeMimeDetector("image/png"), FakeImageConverter())
    with pytest.raises(InvalidMediaPayloadException):
        facade.optimize(b"", AssetCategory.AVATAR)


def test_given_large_upload_when_inspected_then_only_the_first_2048_bytes_reach_the_detector() -> None:
    detector = FakeMimeDetector("image/jpeg")
    ImageOptimizationFacade(detector, FakeImageConverter()).optimize(
        b"a" * 10_000, AssetCategory.AVATAR
    )
    assert [len(head) for head in detector.received] == [MAGIC_HEAD_BYTES]
