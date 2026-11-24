"""Unmanaged Django model mirroring infra/database/migrations/04_symbiolink_media_db.sql.

The DDL is owned by the migration script and the runtime role only has DML privileges,
so Django never creates, alters or migrates this table. The table name is unqualified:
the role's search_path resolves media_core.
"""

from django.db import models

APP_LABEL = "media_assets"


class MediaAssetModel(models.Model):
    id = models.UUIDField(primary_key=True)
    account_id = models.UUIDField()
    profile_id = models.UUIDField()
    file_hash_sha256 = models.CharField(max_length=64)
    original_filename = models.CharField(max_length=255)
    mime_type = models.CharField(max_length=64)
    file_size_bytes = models.BigIntegerField()
    s3_bucket = models.CharField(max_length=64)
    s3_key = models.CharField(max_length=512)
    public_url = models.CharField(max_length=1024)
    created_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = "media_assets"
        app_label = APP_LABEL
