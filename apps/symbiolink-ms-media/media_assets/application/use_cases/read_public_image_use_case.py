from media_assets.domain.models.public_image_key import PublicImageKey
from media_assets.domain.ports.object_storage import ObjectStorage, StoredObject


class ReadPublicImageUseCase:
    """Reads a processed image by its content-addressed key; the bucket itself stays private."""

    def __init__(self, storage: ObjectStorage) -> None:
        self._storage = storage

    def execute(self, raw_key: str) -> StoredObject:
        return self._storage.get(PublicImageKey.parse(raw_key).value)
