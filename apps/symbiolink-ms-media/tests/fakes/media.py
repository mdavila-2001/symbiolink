from media_assets.domain.models.asset_category import ImageBounds
from media_assets.domain.models.content_hash import ContentHash
from media_assets.domain.models.identifiers import AccountId
from media_assets.domain.models.media_asset import MediaAsset, MediaAssetLookup, MissingMediaAsset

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


class InMemoryMediaAssets:
    def __init__(self) -> None:
        self.saved: list[MediaAsset] = []

    def find_by_hash(self, account_id: AccountId, content_hash: ContentHash) -> MediaAssetLookup:
        for asset in self.saved:
            if asset.account_id == account_id and asset.content_hash == content_hash:
                return asset
        return MissingMediaAsset(account_id, content_hash)

    def save(self, asset: MediaAsset) -> None:
        self.saved.append(asset)
