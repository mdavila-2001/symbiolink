"""Composition root: the only place that wires concrete adapters to use cases."""

from django.conf import settings

from media_assets.application.image_optimization_facade import ImageOptimizationFacade
from media_assets.application.use_cases.read_public_image_use_case import ReadPublicImageUseCase
from media_assets.application.use_cases.upload_image_use_case import UploadImageUseCase
from media_assets.infrastructure.adapters.django_media_asset_repository import (
    DjangoMediaAssetRepository,
)
from media_assets.infrastructure.adapters.libmagic_mime_detector import LibmagicMimeDetector
from media_assets.infrastructure.adapters.pillow_webp_converter import PillowWebpConverter
from media_assets.infrastructure.adapters.s3_object_storage import S3ObjectStorage


def build_object_storage() -> S3ObjectStorage:
    return S3ObjectStorage.connect(
        settings.AWS_ENDPOINT_URL_S3, settings.AWS_REGION, settings.AWS_STORAGE_BUCKET_NAME
    )


def build_read_public_image_use_case() -> ReadPublicImageUseCase:
    return ReadPublicImageUseCase(build_object_storage())


def build_upload_image_use_case() -> UploadImageUseCase:
    optimizer = ImageOptimizationFacade(LibmagicMimeDetector(), PillowWebpConverter())
    return UploadImageUseCase(optimizer, build_object_storage(), DjangoMediaAssetRepository())
