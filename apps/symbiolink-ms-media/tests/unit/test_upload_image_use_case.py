import io
from uuid import uuid4

import pytest

from media_assets.application.dto.upload_image_command import UploadImageCommand
from media_assets.application.image_optimization_facade import ImageOptimizationFacade
from media_assets.application.payload_reader import read_payload
from media_assets.application.use_cases.upload_image_use_case import UploadImageUseCase
from media_assets.domain.models.asset_category import AssetCategory
from media_assets.domain.exceptions import DuplicateMediaAssetException
from media_assets.domain.models.identifiers import AccountId, ProfileId
from media_assets.domain.models.media_asset import AssetOwner, MediaAsset
from tests.fakes.media import (
    WEBP_OUTPUT,
    FakeImageConverter,
    FakeMimeDetector,
    FakeObjectStorage,
    InMemoryMediaAssets,
)

MAX_BYTES = 1024 * 1024


def _owner(profile: ProfileId | None = None) -> AssetOwner:
    return AssetOwner(AccountId(uuid4()), profile or ProfileId(uuid4()))


def _command(owner: AssetOwner, content: bytes = b"original-image") -> UploadImageCommand:
    return UploadImageCommand(
        owner, "me.png", read_payload(io.BytesIO(content), MAX_BYTES), AssetCategory.AVATAR
    )


def _use_case() -> tuple[UploadImageUseCase, FakeObjectStorage, InMemoryMediaAssets, FakeImageConverter]:
    storage, assets, converter = FakeObjectStorage(), InMemoryMediaAssets(), FakeImageConverter()
    optimizer = ImageOptimizationFacade(FakeMimeDetector("image/png"), converter)
    return UploadImageUseCase(optimizer, storage, assets), storage, assets, converter


def test_given_new_image_when_uploaded_then_webp_is_stored_and_registered() -> None:
    use_case, storage, assets, _ = _use_case()
    owner = _owner()
    result = use_case.execute(_command(owner))
    assert result.deduplicated is False
    assert storage.objects == {result.asset.object_key: (WEBP_OUTPUT, "image/webp")}
    path = f"{owner.account_id}/{owner.profile_id}/{result.asset.content_hash.value}.webp"
    assert result.asset.object_key == path
    assert result.asset.public_path == f"/{path}"
    assert (result.asset.size_bytes, result.asset.bucket) == (len(WEBP_OUTPUT), "test-bucket")
    assert assets.saved == [result.asset]


def test_given_same_image_twice_when_uploaded_then_existing_asset_is_returned_without_reprocessing() -> None:
    use_case, storage, assets, converter = _use_case()
    owner = _owner()
    first = use_case.execute(_command(owner))
    second = use_case.execute(_command(owner))
    assert second.deduplicated is True
    assert second.asset == first.asset
    assert len(converter.calls) == 1 and len(storage.objects) == 1 and len(assets.saved) == 1


def test_given_same_image_from_another_account_when_uploaded_then_it_is_not_deduplicated_across_tenants() -> None:
    use_case, storage, assets, _ = _use_case()
    mine = use_case.execute(_command(_owner()))
    theirs = use_case.execute(_command(_owner()))
    assert theirs.deduplicated is False
    assert theirs.asset.object_key != mine.asset.object_key
    assert len(storage.objects) == 2 and len(assets.saved) == 2


def test_given_same_image_in_two_profiles_of_one_account_when_uploaded_then_each_profile_keeps_its_own_asset() -> None:
    use_case, storage, assets, converter = _use_case()
    account = AccountId(uuid4())
    first = use_case.execute(_command(AssetOwner(account, ProfileId(uuid4()))))
    second = use_case.execute(_command(AssetOwner(account, ProfileId(uuid4()))))
    assert second.deduplicated is False
    assert first.asset.object_key != second.asset.object_key
    assert first.asset.content_hash == second.asset.content_hash
    assert len(storage.objects) == 2 and len(assets.saved) == 2 and len(converter.calls) == 2


class _LosesTheRace(InMemoryMediaAssets):
    """The first save loses the unique constraint to a concurrent upload of the same bytes."""

    def __init__(self) -> None:
        super().__init__()
        self._raced = False

    def save(self, asset: MediaAsset) -> None:
        if not self._raced:
            self._raced = True
            self.saved.append(asset)  # the concurrent winner registered it first
            raise DuplicateMediaAssetException()
        super().save(asset)


def test_given_concurrent_upload_wins_the_race_when_saving_then_its_asset_is_reused_not_an_error() -> None:
    assets = _LosesTheRace()
    optimizer = ImageOptimizationFacade(FakeMimeDetector("image/png"), FakeImageConverter())
    result = UploadImageUseCase(optimizer, FakeObjectStorage(), assets).execute(_command(_owner()))
    assert result.deduplicated is True
    assert result.asset == assets.saved[0]
    assert len(assets.saved) == 1


class _AlwaysDuplicate(InMemoryMediaAssets):
    def save(self, asset: MediaAsset) -> None:
        raise DuplicateMediaAssetException()


def test_given_duplicate_error_but_no_asset_to_reuse_when_saving_then_the_error_is_not_hidden() -> None:
    optimizer = ImageOptimizationFacade(FakeMimeDetector("image/png"), FakeImageConverter())
    use_case = UploadImageUseCase(optimizer, FakeObjectStorage(), _AlwaysDuplicate())
    with pytest.raises(DuplicateMediaAssetException):
        use_case.execute(_command(_owner()))
