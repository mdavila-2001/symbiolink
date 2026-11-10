import json
from collections.abc import Callable
from uuid import uuid4

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.http import HttpRequest, HttpResponse
from django.http.response import HttpResponseBase
from django.test import RequestFactory

from media_assets.application.image_optimization_facade import ImageOptimizationFacade
from media_assets.application.use_cases.upload_image_use_case import UploadImageUseCase
from media_assets.infrastructure.adapters.django_media_asset_repository import (
    DjangoMediaAssetRepository,
)
from media_assets.infrastructure.adapters.libmagic_mime_detector import LibmagicMimeDetector
from media_assets.infrastructure.adapters.pillow_webp_converter import PillowWebpConverter
from media_assets.infrastructure.persistence.models import MediaAssetModel
from media_assets.interfaces.api.views import UploadImageView
from tests.conftest import animated_gif, image_bytes
from tests.fakes.media import FakeObjectStorage

pytestmark = [pytest.mark.integration, pytest.mark.django_db]

ViewFn = Callable[[HttpRequest], HttpResponseBase]


def _post(view: ViewFn, data: bytes, account: str, profile: str) -> tuple[int, dict[str, object]]:
    request = RequestFactory().post(
        "/api/v1/media/upload",
        {"file": SimpleUploadedFile("a.png", data), "category": "avatar", "profileId": profile},
        headers={"X-Account-Id": account},
    )
    response = view(request)
    assert isinstance(response, HttpResponse)
    return response.status_code, json.loads(response.content)


def _view(storage: FakeObjectStorage) -> ViewFn:
    optimizer = ImageOptimizationFacade(LibmagicMimeDetector(), PillowWebpConverter())
    use_case = UploadImageUseCase(optimizer, storage, DjangoMediaAssetRepository())
    return UploadImageView.as_view(use_case=use_case, storage=storage)


def test_given_real_database_when_same_image_goes_to_two_profiles_and_twice_to_one_then_rules_hold() -> None:
    storage, account = FakeObjectStorage(), str(uuid4())
    view, data = _view(storage), image_bytes("PNG")
    profile_a, profile_b = str(uuid4()), str(uuid4())

    assert _post(view, data, account, profile_a)[0] == 201
    assert _post(view, data, account, profile_b)[0] == 201  # another project of the same account
    status, again = _post(view, data, account, profile_a)  # same project, same image
    assert (status, again["deduplicated"]) == (200, True)

    assert MediaAssetModel.objects.filter(account_id=account).count() == 2
    assert len(storage.objects) == 2


def test_given_another_account_when_it_uploads_the_same_image_then_it_gets_its_own_asset() -> None:
    storage, profile = FakeObjectStorage(), str(uuid4())
    view, data = _view(storage), image_bytes("PNG")
    status_mine, mine = _post(view, data, str(uuid4()), profile)
    status_theirs, theirs = _post(view, data, str(uuid4()), profile)
    assert (status_mine, status_theirs) == (201, 201)
    assert mine["assetId"] != theirs["assetId"] and mine["path"] != theirs["path"]


def test_given_animated_gif_when_uploaded_to_the_real_database_then_it_is_registered_as_webp() -> None:
    account, profile = str(uuid4()), str(uuid4())
    status, body = _post(_view(FakeObjectStorage()), animated_gif(), account, profile)
    row = MediaAssetModel.objects.get(id=str(body["assetId"]))
    assert status == 201 and row.mime_type == "image/webp" and row.s3_key.endswith(".webp")
