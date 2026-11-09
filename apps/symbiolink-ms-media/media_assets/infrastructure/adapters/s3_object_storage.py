from __future__ import annotations

from typing import Any

import boto3
from botocore.client import Config

PRESIGNED_URL_TTL_SECONDS = 900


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

    def presigned_url(self, key: str) -> str:
        return str(
            self._client.generate_presigned_url(
                ClientMethod="get_object",
                Params={"Bucket": self._bucket, "Key": key},
                ExpiresIn=PRESIGNED_URL_TTL_SECONDS,
            )
        )
