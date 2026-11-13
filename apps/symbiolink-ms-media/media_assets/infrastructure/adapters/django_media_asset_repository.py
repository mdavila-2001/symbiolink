from django.db import IntegrityError, transaction
from django.utils import timezone

from media_assets.domain.exceptions import DuplicateMediaAssetException
from media_assets.domain.models.content_hash import ContentHash
from media_assets.domain.models.identifiers import AccountId, MediaAssetId, ProfileId
from media_assets.domain.models.media_asset import (
    STORED_MIME_TYPE,
    AssetOwner,
    MediaAsset,
    MediaAssetLookup,
    MissingMediaAsset,
)
from media_assets.infrastructure.persistence.models import MediaAssetModel


class DjangoMediaAssetRepository:
    def find_by_hash(self, owner: AssetOwner, content_hash: ContentHash) -> MediaAssetLookup:
        record = MediaAssetModel.objects.filter(
            account_id=owner.account_id,
            profile_id=owner.profile_id,
            file_hash_sha256=content_hash.value,
        ).first()
        if record is None:
            return MissingMediaAsset(owner, content_hash)
        return _to_domain(record)

    def save(self, asset: MediaAsset) -> None:
        try:
            # atomic(): a failed INSERT must not poison an enclosing transaction.
            with transaction.atomic():
                MediaAssetModel.objects.create(**_to_columns(asset))
        except IntegrityError as error:
            raise DuplicateMediaAssetException() from error


def _to_columns(asset: MediaAsset) -> dict[str, object]:
    return {
        "id": asset.id,
        "account_id": asset.account_id,
        "profile_id": asset.profile_id,
        "file_hash_sha256": asset.content_hash.value,
        "original_filename": asset.original_filename,
        "mime_type": STORED_MIME_TYPE.value,
        "file_size_bytes": asset.size_bytes,
        "s3_bucket": asset.bucket,
        "s3_key": asset.object_key,
        "public_url": asset.public_path,
        # Django always sends every column, so the DDL default cannot apply: set it here.
        "created_at": timezone.now(),
    }


def _to_domain(record: MediaAssetModel) -> MediaAsset:
    return MediaAsset(
        id=MediaAssetId(record.id),
        account_id=AccountId(record.account_id),
        profile_id=ProfileId(record.profile_id),
        content_hash=ContentHash(record.file_hash_sha256),
        original_filename=record.original_filename,
        size_bytes=record.file_size_bytes,
        bucket=record.s3_bucket,
        object_key=record.s3_key,
    )
