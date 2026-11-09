from dataclasses import dataclass

from media_assets.application.payload_reader import UploadedPayload
from media_assets.domain.models.asset_category import AssetCategory
from media_assets.domain.models.identifiers import AccountId


@dataclass(frozen=True)
class UploadImageCommand:
    account_id: AccountId
    original_filename: str
    payload: UploadedPayload
    category: AssetCategory
