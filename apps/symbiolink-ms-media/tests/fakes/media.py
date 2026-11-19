from media_assets.domain.exceptions import StoredImageNotFoundException
from media_assets.domain.models.asset_category import ImageBounds
from media_assets.domain.models.content_hash import ContentHash
from media_assets.domain.models.media_asset import (
    AssetOwner,
    MediaAsset,
    MediaAssetLookup,
    MissingMediaAsset,
)
from media_assets.domain.ports.object_storage import StoredObject

WEBP_OUTPUT = b"RIFF....WEBPfake"


class FakeMimeDetector:
    def __init__(self, detected: str) -> None:
        self.detected = detected
        self.received: list[bytes] = []

    def detect(self, head: bytes) -> str:
        self.received.append(head)
        return self.detected


class FakeImageConverter:
    def __init__(self) -> None:
        self.calls: list[tuple[bytes, ImageBounds]] = []

    def to_webp(self, raw: bytes, bounds: ImageBounds) -> bytes:
        self.calls.append((raw, bounds))
        return WEBP_OUTPUT


class FakeObjectStorage:
    bucket = "test-bucket"

    def __init__(self) -> None:
        self.objects: dict[str, tuple[bytes, str]] = {}

    def put(self, key: str, data: bytes, content_type: str) -> None:
        self.objects[key] = (data, content_type)

    def get(self, key: str) -> StoredObject:
        if key not in self.objects:
            raise StoredImageNotFoundException(key)
        data, content_type = self.objects[key]
        return StoredObject(data, content_type)

    def presigned_url(self, key: str) -> str:
        return f"https://storage.test/{key}?X-Amz-Expires=900"


class InMemoryMediaAssets:
    def __init__(self) -> None:
        self.saved: list[MediaAsset] = []

    def find_by_hash(self, owner: AssetOwner, content_hash: ContentHash) -> MediaAssetLookup:
        for asset in self.saved:
            same_owner = (asset.account_id, asset.profile_id) == (owner.account_id, owner.profile_id)
            if same_owner and asset.content_hash == content_hash:
                return asset
        return MissingMediaAsset(owner, content_hash)

    def save(self, asset: MediaAsset) -> None:
        self.saved.append(asset)
