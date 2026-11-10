import pytest

from media_assets.domain.exceptions import InvalidMediaPayloadException
from media_assets.domain.models.allowed_mime_type import AllowedMimeType
from media_assets.domain.models.asset_category import AssetCategory
from media_assets.domain.models.content_hash import ContentHash


@pytest.mark.parametrize("bad", ["", "abc", "G" * 64, "A" * 64, "a" * 63, "a" * 65])
def test_given_malformed_digest_when_built_then_rejected(bad: str) -> None:
    with pytest.raises(ValueError):
        ContentHash(bad)


def test_given_valid_digest_when_built_then_kept() -> None:
    assert ContentHash("a" * 64).value == "a" * 64


@pytest.mark.parametrize("mime", ["image/jpeg", "image/png", "image/webp", "image/gif"])
def test_given_permitted_mime_when_resolved_then_accepted(mime: str) -> None:
    assert AllowedMimeType.from_detected(mime).value == mime


def test_given_other_mime_when_resolved_then_domain_error_names_it() -> None:
    with pytest.raises(InvalidMediaPayloadException, match="text/plain"):
        AllowedMimeType.from_detected("text/plain")


def test_given_categories_when_bounds_requested_then_avatar_is_400_square_and_banner_is_1080p() -> None:
    assert (AssetCategory.AVATAR.bounds.width, AssetCategory.AVATAR.bounds.height) == (400, 400)
    assert (AssetCategory.BANNER.bounds.width, AssetCategory.BANNER.bounds.height) == (1920, 1080)
