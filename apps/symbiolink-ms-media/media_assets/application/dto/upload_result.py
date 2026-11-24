from dataclasses import dataclass

from media_assets.domain.models.media_asset import MediaAsset


@dataclass(frozen=True)
class UploadResult:
    asset: MediaAsset
    deduplicated: bool
