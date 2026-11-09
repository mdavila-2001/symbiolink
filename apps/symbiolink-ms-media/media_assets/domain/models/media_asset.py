from __future__ import annotations

from dataclasses import dataclass
from uuid import uuid4

from media_assets.domain.models.allowed_mime_type import AllowedMimeType
from media_assets.domain.models.content_hash import ContentHash
from media_assets.domain.models.identifiers import AccountId, MediaAssetId, ProfileId

STORED_MIME_TYPE = AllowedMimeType.WEBP
STORED_EXTENSION = "webp"


@dataclass(frozen=True)
class AssetOwner:
    """Whose namespace an asset lives in: one of the caller's own profile projects."""

    account_id: AccountId
    profile_id: ProfileId


@dataclass(frozen=True)
class MediaAsset:
    """A processed image. Every stored object is WebP, whatever the upload was."""

    id: MediaAssetId
    account_id: AccountId
    profile_id: ProfileId
    content_hash: ContentHash
    original_filename: str
    size_bytes: int
    bucket: str
    object_key: str

    @property
    def public_path(self) -> str:
        """Stable /<account>/<profile>/<hash>.webp identifier; the bucket itself stays private."""
        return f"/{self.object_key}"


@dataclass(frozen=True)
class StagedAsset:
    """Identity and location of an asset whose bytes are not stored yet."""

    account_id: AccountId
    profile_id: ProfileId
    content_hash: ContentHash
    original_filename: str
    object_key: str

    @classmethod
    def create(
        cls, owner: AssetOwner, content_hash: ContentHash, original_filename: str
    ) -> StagedAsset:
        key = f"{owner.account_id}/{owner.profile_id}/{content_hash.value}.{STORED_EXTENSION}"
        return cls(owner.account_id, owner.profile_id, content_hash, original_filename, key)

    def stored(self, size_bytes: int, bucket: str) -> MediaAsset:
        return MediaAsset(
            id=MediaAssetId(uuid4()),
            account_id=self.account_id,
            profile_id=self.profile_id,
            content_hash=self.content_hash,
            original_filename=self.original_filename,
            size_bytes=size_bytes,
            bucket=bucket,
            object_key=self.object_key,
        )


@dataclass(frozen=True)
class MissingMediaAsset:
    """Special Case: no asset with that content exists in the profile (no None)."""

    owner: AssetOwner
    content_hash: ContentHash


MediaAssetLookup = MediaAsset | MissingMediaAsset
