import io
from uuid import uuid4

from media_assets.application.dto.upload_image_command import UploadImageCommand
from media_assets.application.image_optimization_facade import ImageOptimizationFacade
from media_assets.application.payload_reader import read_payload
from media_assets.application.use_cases.upload_image_use_case import UploadImageUseCase
from media_assets.domain.models.asset_category import AssetCategory
from media_assets.domain.models.identifiers import AccountId
from tests.fakes.media import (
    WEBP_OUTPUT,
    FakeImageConverter,
    FakeMimeDetector,
    FakeObjectStorage,
    InMemoryMediaAssets,
)

MAX_BYTES = 1024 * 1024


def _command(account: AccountId, content: bytes = b"original-image") -> UploadImageCommand:
    return UploadImageCommand(
        account, "me.png", read_payload(io.BytesIO(content), MAX_BYTES), AssetCategory.AVATAR
    )


def _use_case() -> tuple[UploadImageUseCase, FakeObjectStorage, InMemoryMediaAssets, FakeImageConverter]:
    storage, assets, converter = FakeObjectStorage(), InMemoryMediaAssets(), FakeImageConverter()
    optimizer = ImageOptimizationFacade(FakeMimeDetector("image/png"), converter)
    return UploadImageUseCase(optimizer, storage, assets), storage, assets, converter


def test_given_new_image_when_uploaded_then_webp_is_stored_and_registered() -> None:
    use_case, storage, assets, _ = _use_case()
    account = AccountId(uuid4())
    result = use_case.execute(_command(account))
    assert result.deduplicated is False
    assert storage.objects == {result.asset.object_key: (WEBP_OUTPUT, "image/webp")}
    assert result.asset.object_key == f"{account}/{result.asset.content_hash.value}.webp"
    assert (result.asset.size_bytes, result.asset.bucket) == (len(WEBP_OUTPUT), "test-bucket")
    assert assets.saved == [result.asset]


def test_given_same_image_twice_when_uploaded_then_existing_asset_is_returned_without_reprocessing() -> None:
    use_case, storage, assets, converter = _use_case()
    account = AccountId(uuid4())
    first = use_case.execute(_command(account))
    second = use_case.execute(_command(account))
    assert second.deduplicated is True
    assert second.asset == first.asset
    assert len(converter.calls) == 1 and len(storage.objects) == 1 and len(assets.saved) == 1


def test_given_same_image_from_another_account_when_uploaded_then_it_is_not_deduplicated_across_tenants() -> None:
    use_case, storage, assets, _ = _use_case()
    mine = use_case.execute(_command(AccountId(uuid4())))
    theirs = use_case.execute(_command(AccountId(uuid4())))
    assert theirs.deduplicated is False
    assert theirs.asset.object_key != mine.asset.object_key
    assert len(storage.objects) == 2 and len(assets.saved) == 2
