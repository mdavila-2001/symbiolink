import json

import pytest
from botocore.exceptions import ClientError
from botocore.stub import Stubber
from django.test import RequestFactory

from media_assets.application.use_cases.read_public_image_use_case import ReadPublicImageUseCase
from media_assets.domain.exceptions import StoredImageNotFoundException
from media_assets.domain.models.public_image_key import PublicImageKey
from media_assets.infrastructure.adapters.s3_object_storage import S3ObjectStorage
from media_assets.interfaces.api.views import PublicImageView
from tests.fakes.media import FakeObjectStorage
from tests.unit.test_s3_object_storage import BUCKET, _client

ACCOUNT = "3f0b5d6e-0000-4000-8000-000000000001"
PROFILE = "7a1c9e22-0000-4000-8000-000000000002"
DIGEST = "a" * 64
KEY = f"{ACCOUNT}/{PROFILE}/{DIGEST}.webp"
WEBP = b"RIFF....WEBPfake"
PROBLEM = "application/problem+json"


def _storage_with_image() -> FakeObjectStorage:
    storage = FakeObjectStorage()
    storage.put(KEY, WEBP, "image/webp")
    return storage


def _view(storage: FakeObjectStorage) -> object:
    return PublicImageView.as_view(use_case=ReadPublicImageUseCase(storage))


@pytest.mark.parametrize(
    "raw",
    [
        "",
        "../secret.webp",
        f"{ACCOUNT}/{PROFILE}/{DIGEST}.png",
        f"{ACCOUNT}/{PROFILE}/{'A' * 64}.webp",
        f"{ACCOUNT}/{PROFILE}/{'a' * 63}.webp",
        f"{ACCOUNT}/{PROFILE}/{DIGEST}.webp/extra",
        f"{ACCOUNT}/../{PROFILE}/{DIGEST}.webp",
        f"other-bucket/{ACCOUNT}/{PROFILE}/{DIGEST}.webp",
        f"{ACCOUNT}/{PROFILE}/{DIGEST}.webp\n",
    ],
)
def test_given_a_key_that_is_not_account_profile_hash_webp_then_it_is_not_found(raw: str) -> None:
    with pytest.raises(StoredImageNotFoundException):
        PublicImageKey.parse(raw)


def test_given_a_valid_key_then_it_exposes_the_content_hash() -> None:
    assert PublicImageKey.parse(KEY).content_hash == DIGEST


def test_given_a_stored_image_when_read_then_bytes_and_type_come_back() -> None:
    image = ReadPublicImageUseCase(_storage_with_image()).execute(KEY)
    assert (image.data, image.content_type) == (WEBP, "image/webp")


def test_given_a_valid_key_without_object_when_read_then_it_is_not_found() -> None:
    with pytest.raises(StoredImageNotFoundException):
        ReadPublicImageUseCase(FakeObjectStorage()).execute(KEY)


def test_given_a_stored_image_when_requested_anonymously_then_200_with_immutable_cache() -> None:
    request = RequestFactory().get(f"/api/v1/media/files/{KEY}")

    response = _view(_storage_with_image())(request, key=KEY)  # type: ignore[operator]

    assert response.status_code == 200 and response.content == WEBP
    assert response["Content-Type"] == "image/webp"
    assert response["Cache-Control"] == "public, max-age=31536000, immutable"
    assert response["X-Content-Type-Options"] == "nosniff"


def test_given_a_missing_or_malformed_key_when_requested_then_404_problem_json() -> None:
    for key in (f"{ACCOUNT}/{PROFILE}/{'b' * 64}.webp", "../etc/passwd"):
        request = RequestFactory().get(f"/api/v1/media/files/{key}")

        response = _view(_storage_with_image())(request, key=key)  # type: ignore[operator]

        assert response.status_code == 404 and response["Content-Type"] == PROBLEM
        assert json.loads(response.content)["code"] == "ERR_NOT_FOUND_404"


def test_given_an_s3_object_when_get_then_body_and_content_type_are_returned() -> None:
    client = _client()
    with Stubber(client) as stubber:
        stubber.add_response(
            "get_object",
            {"Body": _body(WEBP), "ContentType": "image/webp"},
            {"Bucket": BUCKET, "Key": KEY},
        )
        image = S3ObjectStorage(client, BUCKET).get(KEY)
        stubber.assert_no_pending_responses()
    assert (image.data, image.content_type) == (WEBP, "image/webp")


def test_given_no_such_key_in_s3_when_get_then_it_is_not_found() -> None:
    client = _client()
    with Stubber(client) as stubber:
        stubber.add_client_error("get_object", service_error_code="NoSuchKey", http_status_code=404)
        with pytest.raises(StoredImageNotFoundException):
            S3ObjectStorage(client, BUCKET).get(KEY)


def test_given_any_other_s3_failure_when_get_then_the_error_is_not_swallowed() -> None:
    client = _client()
    with Stubber(client) as stubber:
        stubber.add_client_error("get_object", service_error_code="AccessDenied", http_status_code=403)
        with pytest.raises(ClientError):
            S3ObjectStorage(client, BUCKET).get(KEY)


def _body(data: bytes) -> object:
    from io import BytesIO

    from botocore.response import StreamingBody

    return StreamingBody(BytesIO(data), len(data))
