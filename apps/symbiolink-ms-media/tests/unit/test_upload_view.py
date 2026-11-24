import json
from collections.abc import Callable
from uuid import uuid4

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.http import HttpRequest, HttpResponse
from django.http.response import HttpResponseBase
from django.test import RequestFactory
from pytest_django.fixtures import Settings

from media_assets.application.image_optimization_facade import ImageOptimizationFacade
from media_assets.application.use_cases.upload_image_use_case import UploadImageUseCase
from media_assets.domain.ports.mime_detector import MimeDetector
from media_assets.infrastructure.adapters.libmagic_mime_detector import (
    LibmagicMimeDetector,
    is_libmagic_available,
)
from media_assets.infrastructure.adapters.pillow_webp_converter import PillowWebpConverter
from media_assets.interfaces.api.views import HealthView, UploadImageView
from tests.conftest import animated_gif, image_bytes
from tests.fakes.media import FakeObjectStorage, InMemoryMediaAssets

URL = "/api/v1/media/upload"
ACCOUNT = str(uuid4())
PROFILE = str(uuid4())
PROBLEM = "application/problem+json"
ViewFn = Callable[[HttpRequest], HttpResponseBase]


class _SignatureTestDetector:
    """Host-portable magic-byte check used only in unit tests when libmagic.dll is absent."""

    def detect(self, head: bytes) -> str:
        if head.startswith(b"\x89PNG\r\n\x1a\n"):
            return "image/png"
        if head.startswith(b"\xff\xd8\xff"):
            return "image/jpeg"
        if head.startswith(b"RIFF") and head[8:12] == b"WEBP":
            return "image/webp"
        if head.startswith((b"GIF87a", b"GIF89a")):
            return "image/gif"
        return "text/plain"


def _view(
    storage: FakeObjectStorage | None = None, assets: InMemoryMediaAssets | None = None
) -> ViewFn:
    storage, assets = storage or FakeObjectStorage(), assets or InMemoryMediaAssets()
    detector: MimeDetector = LibmagicMimeDetector() if is_libmagic_available() else _SignatureTestDetector()
    optimizer = ImageOptimizationFacade(detector, PillowWebpConverter())
    return UploadImageView.as_view(
        use_case=UploadImageUseCase(optimizer, storage, assets), storage=storage
    )


def _post(
    data: bytes | None,
    *,
    name: str = "me.png",
    category: str = "avatar",
    profile: str = PROFILE,
    account: str | None = ACCOUNT,
    view: ViewFn | None = None,
) -> HttpResponseBase:
    body: dict[str, object] = {"category": category, "profileId": profile}
    if data is not None:
        body["file"] = SimpleUploadedFile(name, data)
    headers = {"X-Account-Id": account} if account is not None else {}
    return (view or _view())(RequestFactory().post(URL, body, headers=headers))


def _json(response: HttpResponseBase) -> dict[str, object]:
    assert isinstance(response, HttpResponse)
    payload: dict[str, object] = json.loads(response.content)
    return payload


def test_given_new_png_when_uploaded_then_201_with_path_and_15_minute_url() -> None:
    storage = FakeObjectStorage()
    response = _post(image_bytes("PNG"), view=_view(storage))
    body = _json(response)
    assert response.status_code == 201
    assert body["profileId"] == PROFILE and body["deduplicated"] is False
    assert body["mimeType"] == "image/webp" and body["urlExpiresInSeconds"] == 900
    assert str(body["path"]).startswith(f"/{ACCOUNT}/{PROFILE}/") and str(body["path"]).endswith(".webp")
    assert str(body["url"]).startswith("https://storage.test/") and len(storage.objects) == 1
    # The stable address is the path under the public files route: it never expires.
    assert body["publicUrl"] == f"/api/v1/media/files{body['path']}"


def test_given_same_image_twice_when_uploaded_then_second_is_200_deduplicated_with_same_asset() -> None:
    view, data = _view(), image_bytes("PNG")
    first, second = _post(data, view=view), _post(data, view=view)
    assert (first.status_code, second.status_code) == (201, 200)
    assert _json(second)["deduplicated"] is True
    assert _json(second)["assetId"] == _json(first)["assetId"]


def test_given_animated_gif_when_uploaded_then_it_is_accepted_and_stored_as_animated_webp() -> None:
    storage = FakeObjectStorage()
    response = _post(animated_gif(frames=3), name="dance.gif", view=_view(storage))
    assert response.status_code == 201
    (stored, content_type), = storage.objects.values()
    assert content_type == "image/webp" and stored[:4] == b"RIFF" and b"ANMF" in stored


def test_given_script_renamed_as_png_when_uploaded_then_415_problem_and_nothing_is_stored() -> None:
    storage = FakeObjectStorage()
    response = _post(b"<script>alert(1)</script>", name="evil.png", view=_view(storage))
    assert response.status_code == 415 and response["Content-Type"] == PROBLEM
    assert _json(response)["code"] == "ERR_IMAGE_REJECTED_415" and storage.objects == {}


@pytest.mark.parametrize("account", [None, "", "not-a-uuid"])
def test_given_missing_or_invalid_identity_header_when_uploaded_then_401(account: str | None) -> None:
    response = _post(image_bytes("PNG"), account=account)
    assert response.status_code == 401 and _json(response)["code"] == "ERR_UNAUTHENTICATED_401"


@pytest.mark.parametrize(
    ("kwargs", "field"),
    [
        ({"data": None}, "file"),
        ({"data": image_bytes("PNG"), "category": "poster"}, "category"),
        ({"data": image_bytes("PNG"), "profile": "nope"}, "profileId"),
    ],
)
def test_given_bad_form_when_uploaded_then_422_naming_the_field(
    kwargs: dict[str, object], field: str
) -> None:
    response = _post(**kwargs)  # type: ignore[arg-type]
    assert response.status_code == 422 and _json(response)["code"] == "ERR_VALIDATION_422"
    assert field in str(_json(response)["detail"])


def test_given_file_over_the_limit_when_uploaded_then_413(settings: Settings) -> None:
    settings.MAX_UPLOAD_SIZE_BYTES = 1000
    response = _post(b"\x89PNG" + b"0" * 2000)
    assert response.status_code == 413 and _json(response)["code"] == "ERR_PAYLOAD_TOO_LARGE_413"


def test_given_declared_length_far_over_the_limit_when_uploaded_then_413_before_parsing(settings: Settings) -> None:
    settings.MAX_UPLOAD_SIZE_BYTES = 1000
    request = RequestFactory().post(
        URL, {}, headers={"X-Account-Id": ACCOUNT, "Content-Length": "999999999"}
    )
    assert _view()(request).status_code == 413


def test_given_only_post_is_allowed_when_get_then_405() -> None:
    assert _view()(RequestFactory().get(URL, HTTP_X_ACCOUNT_ID=ACCOUNT)).status_code == 405


def test_given_health_when_requested_then_up() -> None:
    response = HealthView.as_view()(RequestFactory().get("/health"))
    assert response.status_code == 200 and _json(response) == {"status": "UP"}
