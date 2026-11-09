from media_assets.application.dto.upload_image_command import UploadImageCommand
from media_assets.application.dto.upload_result import UploadResult
from media_assets.application.image_optimization_facade import ImageOptimizationFacade
from media_assets.domain.exceptions import DuplicateMediaAssetException
from media_assets.domain.models.media_asset import (
    STORED_MIME_TYPE,
    MediaAsset,
    MissingMediaAsset,
    StagedAsset,
)
from media_assets.domain.ports.media_asset_repository import MediaAssetRepository
from media_assets.domain.ports.object_storage import ObjectStorage


class UploadImageUseCase:
    """Dedupe by content hash first; otherwise inspect, optimise, store and register."""

    def __init__(
        self,
        optimizer: ImageOptimizationFacade,
        storage: ObjectStorage,
        assets: MediaAssetRepository,
    ) -> None:
        self._optimizer = optimizer
        self._storage = storage
        self._assets = assets

    def execute(self, command: UploadImageCommand) -> UploadResult:
        match self._assets.find_by_hash(command.owner, command.payload.digest):
            case MediaAsset() as existing:
                return UploadResult(existing, deduplicated=True)
            case MissingMediaAsset():
                return self._store_new(command)

    def _store_new(self, command: UploadImageCommand) -> UploadResult:
        webp = self._optimizer.optimize(command.payload.content, command.category)
        staged = StagedAsset.create(
            command.owner, command.payload.digest, command.original_filename
        )
        # The key is derived from account, profile and hash, so a retry after a failed save rewrites
        # the same object instead of leaving a second one behind.
        self._storage.put(staged.object_key, webp, STORED_MIME_TYPE.value)
        asset = staged.stored(len(webp), self._storage.bucket)
        try:
            self._assets.save(asset)
        except DuplicateMediaAssetException:
            # A concurrent upload of the same bytes won the unique constraint: reuse its asset.
            return self._reuse_registered(command)
        return UploadResult(asset, deduplicated=False)

    def _reuse_registered(self, command: UploadImageCommand) -> UploadResult:
        match self._assets.find_by_hash(command.owner, command.payload.digest):
            case MediaAsset() as existing:
                return UploadResult(existing, deduplicated=True)
            case MissingMediaAsset():
                raise DuplicateMediaAssetException()
