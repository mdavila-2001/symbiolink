from typing import Protocol

from media_assets.domain.models.content_hash import ContentHash
from media_assets.domain.models.media_asset import AssetOwner, MediaAsset, MediaAssetLookup


class MediaAssetRepository(Protocol):
    def find_by_hash(self, owner: AssetOwner, content_hash: ContentHash) -> MediaAssetLookup:
        """Deduplicates per (account, profile): never returns another tenant's or profile's asset."""
        ...

    def save(self, asset: MediaAsset) -> None: ...
