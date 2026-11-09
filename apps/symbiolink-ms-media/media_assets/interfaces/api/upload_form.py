"""Validation of the multipart form of POST /api/v1/media/upload."""

from dataclasses import dataclass
from uuid import UUID

from django.http import HttpRequest

from media_assets.application.payload_reader import ByteSource
from media_assets.domain.models.asset_category import AssetCategory
from media_assets.domain.models.identifiers import ProfileId

FILE_FIELD = "file"
CATEGORY_FIELD = "category"
PROFILE_FIELD = "profileId"
DEFAULT_FILENAME = "upload"
MAX_FILENAME_LENGTH = 255


class InvalidUploadFormException(Exception):
    """The form is missing a field or one of them has an unusable value (422)."""


@dataclass(frozen=True)
class UploadForm:
    file: ByteSource
    filename: str
    category: AssetCategory
    profile_id: ProfileId


def parse_upload_form(request: HttpRequest) -> UploadForm:
    uploaded = request.FILES.get(FILE_FIELD)
    if uploaded is None:
        raise InvalidUploadFormException(f"Form field '{FILE_FIELD}' is required.")
    return UploadForm(
        file=uploaded,
        filename=_safe_filename(uploaded.name),
        category=_category(request.POST.get(CATEGORY_FIELD, "")),
        profile_id=_profile_id(request.POST.get(PROFILE_FIELD, "")),
    )


def _category(raw: str) -> AssetCategory:
    try:
        return AssetCategory(raw.strip().lower())
    except ValueError:
        allowed = ", ".join(category.value for category in AssetCategory)
        raise InvalidUploadFormException(
            f"Form field '{CATEGORY_FIELD}' must be one of: {allowed}."
        ) from None


def _profile_id(raw: str) -> ProfileId:
    try:
        return ProfileId(UUID(raw.strip()))
    except ValueError:
        raise InvalidUploadFormException(
            f"Form field '{PROFILE_FIELD}' must be a valid UUID."
        ) from None


def _safe_filename(raw: str | None) -> str:
    # Only used as a label in the catalog: the stored object is named by hash, never by this.
    name = (raw or "").replace("\\", "/").rsplit("/", 1)[-1].strip()
    return (name or DEFAULT_FILENAME)[:MAX_FILENAME_LENGTH]
