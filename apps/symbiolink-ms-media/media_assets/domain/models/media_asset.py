from __future__ import annotations

from dataclasses import dataclass
from uuid import uuid4

from media_assets.domain.models.allowed_mime_type import AllowedMimeType
from media_assets.domain.models.content_hash import ContentHash
from media_assets.domain.models.identifiers import AccountId, MediaAssetId

STORED_MIME_TYPE = AllowedMimeType.WEBP
STORED_EXTENSION = "webp"


@dataclass(frozen=True)
class MediaAsset:
    """A processed image. Every stored object is WebP, whatever the upload was."""

    id: MediaAssetId
    account_id: AccountId
    content_hash: ContentHash
    original_filename: str
    size_bytes: int
    bucket: str
    object_key: str


@dataclass(frozen=True)
class StagedAsset:
    """Identity and location of an asset whose bytes are not stored yet."""

    account_id: AccountId
    content_hash: ContentHash
    original_filename: str
    object_key: str

    @classmethod
    def create(
        cls, account_id: AccountId, content_hash: ContentHash, original_filename: str
    ) -> StagedAsset:
        key = f"{account_id}/{content_hash.value}.{STORED_EXTENSION}"
        return cls(account_id, content_hash, original_filename, key)

    def stored(self, size_bytes: int, bucket: str) -> MediaAsset:
        return MediaAsset(
            id=MediaAssetId(uuid4()),
            account_id=self.account_id,
            content_hash=self.content_hash,
            original_filename=self.original_filename,
            size_bytes=size_bytes,
            bucket=bucket,
            object_key=self.object_key,
        )


@dataclass(frozen=True)
class MissingMediaAsset:
    """Special Case: no asset with that content exists for the account (no None)."""

    account_id: AccountId
    content_hash: ContentHash


MediaAssetLookup = MediaAsset | MissingMediaAsset
