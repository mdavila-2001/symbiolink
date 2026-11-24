from __future__ import annotations

from typing import Any

import boto3
from botocore.client import Config
from botocore.exceptions import ClientError

from media_assets.domain.exceptions import StoredImageNotFoundException
from media_assets.domain.ports.object_storage import StoredObject

PRESIGNED_URL_TTL_SECONDS = 900
MISSING_OBJECT_ERROR_CODES = frozenset({"NoSuchKey", "404", "NotFound"})


class S3ObjectStorage:
    """S3-compatible storage (Neon Storage in the cloud, MinIO offline); the bucket stays private."""

    def __init__(self, client: Any, bucket: str) -> None:  # boto3 clients are untyped
        self._client = client
        self._bucket = bucket

    @classmethod
    def connect(cls, endpoint_url: str, region: str, bucket: str) -> S3ObjectStorage:
        """Credentials come from AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY in the environment."""
        client = boto3.client(
            "s3",
            endpoint_url=endpoint_url or None,  # empty = the default AWS endpoint
            region_name=region,
            config=Config(signature_version="s3v4"),
        )
        return cls(client, bucket)

    @property
    def bucket(self) -> str:
        return self._bucket

    def put(self, key: str, data: bytes, content_type: str) -> None:
        self._client.put_object(Bucket=self._bucket, Key=key, Body=data, ContentType=content_type)

    def get(self, key: str) -> StoredObject:
        try:
            response = self._client.get_object(Bucket=self._bucket, Key=key)
        except ClientError as error:
            if error.response.get("Error", {}).get("Code") in MISSING_OBJECT_ERROR_CODES:
                raise StoredImageNotFoundException(key) from error
            raise
        return StoredObject(response["Body"].read(), str(response["ContentType"]))

    def presigned_url(self, key: str) -> str:
        return str(
            self._client.generate_presigned_url(
                ClientMethod="get_object",
                Params={"Bucket": self._bucket, "Key": key},
                ExpiresIn=PRESIGNED_URL_TTL_SECONDS,
            )
        )
