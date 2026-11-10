from dataclasses import dataclass

from media_assets.application.payload_reader import UploadedPayload
from media_assets.domain.models.asset_category import AssetCategory
from media_assets.domain.models.media_asset import AssetOwner


@dataclass(frozen=True)
class UploadImageCommand:
    owner: AssetOwner
    original_filename: str
    payload: UploadedPayload
    category: AssetCategory
