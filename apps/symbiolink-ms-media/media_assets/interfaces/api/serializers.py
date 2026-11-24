from typing import Final

from media_assets.application.dto.upload_result import UploadResult
from media_assets.domain.models.media_asset import STORED_MIME_TYPE

PRESIGNED_URL_TTL_SECONDS: Final[int] = 900
PUBLIC_FILES_PREFIX: Final[str] = "/api/v1/media/files"


def serialize_upload(result: UploadResult, download_url: str) -> dict[str, object]:
    asset = result.asset
    return {
        "assetId": str(asset.id),
        "profileId": str(asset.profile_id),
        "path": asset.public_path,
        "url": download_url,
        # Stable, non-expiring address: store this one (the presigned `url` dies after 15 minutes).
        "publicUrl": f"{PUBLIC_FILES_PREFIX}{asset.public_path}",
        "urlExpiresInSeconds": PRESIGNED_URL_TTL_SECONDS,
        "mimeType": STORED_MIME_TYPE.value,
        "sizeBytes": asset.size_bytes,
        "deduplicated": result.deduplicated,
    }
