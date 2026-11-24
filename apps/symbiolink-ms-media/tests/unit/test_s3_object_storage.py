from urllib.parse import parse_qs, urlparse

import boto3
from botocore.client import BaseClient, Config
from botocore.stub import Stubber

from media_assets.infrastructure.adapters.s3_object_storage import (
    PRESIGNED_URL_TTL_SECONDS,
    S3ObjectStorage,
)

BUCKET = "symbiolink-media"
KEY = "acc/prof/hash.webp"


def _client() -> BaseClient:
    return boto3.client(
        "s3",
        endpoint_url="https://s3.example.test",
        region_name="us-east-2",
        aws_access_key_id="test-id",
        aws_secret_access_key="test-secret",
        config=Config(signature_version="s3v4"),
    )


def test_given_object_when_put_then_bucket_key_body_and_content_type_are_sent() -> None:
    client = _client()
    with Stubber(client) as stubber:
        stubber.add_response(
            "put_object",
            {},
            {"Bucket": BUCKET, "Key": KEY, "Body": b"webp", "ContentType": "image/webp"},
        )
        S3ObjectStorage(client, BUCKET).put(KEY, b"webp", "image/webp")
        stubber.assert_no_pending_responses()


def test_given_key_when_presigned_then_url_expires_in_15_minutes_and_points_at_the_object() -> None:
    url = S3ObjectStorage(_client(), BUCKET).presigned_url(KEY)
    parsed, query = urlparse(url), parse_qs(urlparse(url).query)
    assert PRESIGNED_URL_TTL_SECONDS == 900
    assert query["X-Amz-Expires"] == ["900"]
    assert query["X-Amz-Algorithm"] == ["AWS4-HMAC-SHA256"]
    assert KEY in parsed.path and BUCKET in (parsed.netloc + parsed.path)


def test_given_storage_when_bucket_requested_then_the_configured_one_is_exposed() -> None:
    assert S3ObjectStorage(_client(), BUCKET).bucket == BUCKET
