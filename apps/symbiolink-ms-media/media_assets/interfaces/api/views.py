from http import HTTPStatus

from django.conf import settings
from django.http import HttpRequest, HttpResponse, JsonResponse
from django.views import View

from media_assets.application.dto.upload_image_command import UploadImageCommand
from media_assets.application.payload_reader import read_payload
from media_assets.application.use_cases.read_public_image_use_case import ReadPublicImageUseCase
from media_assets.application.use_cases.upload_image_use_case import UploadImageUseCase
from media_assets.container import (
    build_object_storage,
    build_read_public_image_use_case,
    build_upload_image_use_case,
)
from media_assets.domain.exceptions import (
    InvalidMediaPayloadException,
    PayloadTooLargeException,
    StoredImageNotFoundException,
)
from media_assets.domain.models.media_asset import AssetOwner
from media_assets.domain.ports.object_storage import ObjectStorage
from media_assets.interfaces.api.problem_details import ProblemCode, to_problem_response
from media_assets.interfaces.api.security import (
    AuthenticatedAccount,
    UnauthenticatedAccountException,
    authenticate,
)
from media_assets.interfaces.api.serializers import serialize_upload
from media_assets.interfaces.api.upload_form import InvalidUploadFormException, parse_upload_form

# Multipart framing (boundaries, the other fields) on top of the file itself.
MULTIPART_OVERHEAD_BYTES = 64 * 1024
IMMUTABLE_CACHE_CONTROL = "public, max-age=31536000, immutable"


class UploadImageView(View):
    # Class attributes (not __init__) because View.as_view(**kwargs) only accepts keys that
    # already exist on the class; tests override them with as_view(use_case=..., storage=...).
    use_case: UploadImageUseCase = build_upload_image_use_case()
    storage: ObjectStorage = build_object_storage()

    def post(self, request: HttpRequest) -> HttpResponse:
        try:
            account = authenticate(request)
        except UnauthenticatedAccountException as exc:
            return to_problem_response(ProblemCode.UNAUTHENTICATED, str(exc), request.path)
        if _declared_size(request) > settings.MAX_UPLOAD_SIZE_BYTES + MULTIPART_OVERHEAD_BYTES:
            return _too_large(request)
        return self._upload(request, account)

    def _upload(self, request: HttpRequest, account: AuthenticatedAccount) -> HttpResponse:
        try:
            form = parse_upload_form(request)
            payload = read_payload(form.file, settings.MAX_UPLOAD_SIZE_BYTES)
            owner = AssetOwner(account.account_id, form.profile_id)
            result = self.use_case.execute(
                UploadImageCommand(owner, form.filename, payload, form.category)
            )
        except InvalidUploadFormException as exc:
            return to_problem_response(ProblemCode.VALIDATION, str(exc), request.path)
        except PayloadTooLargeException:
            return _too_large(request)
        except InvalidMediaPayloadException as exc:
            return to_problem_response(ProblemCode.IMAGE_REJECTED, str(exc), request.path)
        status = HTTPStatus.OK if result.deduplicated else HTTPStatus.CREATED
        url = self.storage.presigned_url(result.asset.object_key)
        return JsonResponse(serialize_upload(result, url), status=status)


class PublicImageView(View):
    """Anonymous, stable read of a processed image. The key is the SHA-256 of its content, so a
    given URL always returns the same bytes: browsers and CDNs may cache it forever."""

    use_case: ReadPublicImageUseCase = build_read_public_image_use_case()

    def get(self, request: HttpRequest, key: str) -> HttpResponse:
        try:
            image = self.use_case.execute(key)
        except StoredImageNotFoundException:
            return to_problem_response(ProblemCode.NOT_FOUND, "Image not found.", request.path)
        response = HttpResponse(image.data, content_type=image.content_type)
        response["Cache-Control"] = IMMUTABLE_CACHE_CONTROL
        response["X-Content-Type-Options"] = "nosniff"
        return response


class HealthView(View):
    def get(self, request: HttpRequest) -> HttpResponse:
        return JsonResponse({"status": "UP"})


def _declared_size(request: HttpRequest) -> int:
    try:
        return int(request.headers.get("Content-Length", "0"))
    except ValueError:
        return 0


def _too_large(request: HttpRequest) -> HttpResponse:
    detail = f"The upload exceeds the {settings.MAX_UPLOAD_SIZE_BYTES} byte limit."
    return to_problem_response(ProblemCode.PAYLOAD_TOO_LARGE, detail, request.path)
