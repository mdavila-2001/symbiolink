-- ==============================================================================
-- DATABASE: symbiolink_media_db (NeonDB PostgreSQL 16+)
-- SERVICIO: ms-media (Python 3.12 + Django Clean / MinIO S3)
-- PATRÓN: Database-per-Service, Multi-Schema, Deduplicación SHA-256
-- SEGURIDAD: Validación Magic Numbers, conversión WebP, presigned URLs
-- ==============================================================================

-- 1. EXTENSIONES Y ESQUEMAS
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE SCHEMA IF NOT EXISTS media_core;
CREATE SCHEMA IF NOT EXISTS media_infra;

-- Si pgcrypto ya estaba instalada fuera de extensions (p. ej. en public) se recrea alli.
-- Sin CASCADE: si algun objeto depende de ella, la migracion falla en voz alta.
DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace
        WHERE e.extname = 'pgcrypto' AND n.nspname <> 'extensions'
    ) THEN
        DROP EXTENSION pgcrypto;
    END IF;
END $$;
CREATE EXTENSION IF NOT EXISTS "pgcrypto" SCHEMA extensions;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;

-- Rol de aplicacion del servicio (solo DML en runtime; la password la asigna
-- infra/scripts/apply-migrations.mjs desde el entorno, nunca en SQL)
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'media_app_user') THEN
        CREATE ROLE media_app_user NOLOGIN;
    END IF;
END $$;

-- 2. TABLAS DE DOMINIO (media_core)

-- Registro y catálogo de archivos multimedia procesados
CREATE TABLE IF NOT EXISTS media_core.media_assets (
    id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
    account_id UUID NOT NULL,
    file_hash_sha256 VARCHAR(64) NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    mime_type VARCHAR(64) NOT NULL,
    file_size_bytes BIGINT NOT NULL,
    s3_bucket VARCHAR(64) NOT NULL,
    s3_key VARCHAR(512) NOT NULL,
    public_url VARCHAR(1024) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uk_media_hash UNIQUE (file_hash_sha256),
    CONSTRAINT ck_media_size CHECK (file_size_bytes > 0),
    CONSTRAINT ck_media_mime CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp', 'image/gif'))
);

CREATE INDEX IF NOT EXISTS idx_media_account ON media_core.media_assets(account_id);
DROP INDEX IF EXISTS media_core.idx_media_hash;

-- 3. TABLAS DE INFRAESTRUCTURA (media_infra)

CREATE TABLE IF NOT EXISTS media_infra.outbox_messages (
    id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
    aggregate_type VARCHAR(64) NOT NULL,
    aggregate_id VARCHAR(64) NOT NULL,
    event_type VARCHAR(128) NOT NULL,
    payload JSONB NOT NULL,
    attempts INT NOT NULL DEFAULT 0,
    published_at TIMESTAMP WITH TIME ZONE NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_media_outbox_pending ON media_infra.outbox_messages(created_at ASC)
    WHERE published_at IS NULL;

CREATE TABLE IF NOT EXISTS media_infra.inbox_events (
    event_id UUID PRIMARY KEY,
    event_type VARCHAR(128) NOT NULL,
    processed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- PRIVILEGIOS MINIMOS (Regla 05 s2.3): el rol de runtime solo ejecuta DML
-- ==============================================================================
GRANT USAGE ON SCHEMA media_core, media_infra, extensions TO media_app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA media_core TO media_app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA media_infra TO media_app_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA media_core GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO media_app_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA media_infra GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO media_app_user;
ALTER ROLE media_app_user SET search_path = media_core, media_infra, extensions;
