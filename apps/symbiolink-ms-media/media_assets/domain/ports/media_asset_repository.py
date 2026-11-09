from typing import Protocol

from media_assets.domain.models.content_hash import ContentHash
from media_assets.domain.models.identifiers import AccountId
from media_assets.domain.models.media_asset import MediaAsset, MediaAssetLookup


class MediaAssetRepository(Protocol):
    def find_by_hash(self, account_id: AccountId, content_hash: ContentHash) -> MediaAssetLookup:
        """Deduplication is per account (anti-IDOR): never returns another tenant's asset."""
        ...

    def save(self, asset: MediaAsset) -> None: ...
