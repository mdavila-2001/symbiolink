-- ==============================================================================
-- DATABASE: symbiolink_identity_db (NeonDB PostgreSQL 16+)
-- SERVICIO: ms-identity (Java 21 + Spring Boot 3)
-- PATRÓN: Database-per-Service, Multi-Schema (*_core, *_infra, extensions)
-- SEGURIDAD: Zero-Trust, Argon2id/Bcrypt hash, esquemas aislados, rol DML
-- ==============================================================================

-- 1. EXTENSIONES Y ESQUEMAS
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE SCHEMA IF NOT EXISTS identity_core;
CREATE SCHEMA IF NOT EXISTS identity_infra;

-- Habilitar extensión en esquema extensions (aislado de public)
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

-- Revocar privilegios en esquema public por seguridad Zero-Trust
REVOKE ALL ON SCHEMA public FROM PUBLIC;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;

-- Rol de aplicacion del servicio (solo DML en runtime; la password la asigna
-- infra/scripts/apply-migrations.mjs desde el entorno, nunca en SQL)
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'identity_app_user') THEN
        CREATE ROLE identity_app_user NOLOGIN;
    END IF;
END $$;

-- 2. TABLAS DE DOMINIO (identity_core)

-- Cuentas principales de usuario
CREATE TABLE IF NOT EXISTS identity_core.accounts (
    id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
    email VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(32) NOT NULL DEFAULT 'ROLE_USER',
    status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    failed_login_attempts INT NOT NULL DEFAULT 0,
    locked_until TIMESTAMP WITH TIME ZONE NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uk_accounts_email UNIQUE (email),
    CONSTRAINT ck_accounts_status CHECK (status IN ('ACTIVE', 'SUSPENDED', 'PENDING_VERIFICATION')),
    CONSTRAINT ck_accounts_role CHECK (role IN ('ROLE_USER', 'ROLE_ADMIN', 'ROLE_MODERATOR'))
);

DROP INDEX IF EXISTS identity_core.idx_accounts_email;
CREATE INDEX IF NOT EXISTS idx_accounts_status ON identity_core.accounts(status);

-- Sesiones de refresco con rotación estricta y huella de dispositivo
CREATE TABLE IF NOT EXISTS identity_core.refresh_sessions (
    id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
    account_id UUID NOT NULL,
    token_hash VARCHAR(255) NOT NULL,
    device_fingerprint VARCHAR(255) NULL,
    ip_address VARCHAR(45) NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    revoked_at TIMESTAMP WITH TIME ZONE NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_sessions_account FOREIGN KEY (account_id)
        REFERENCES identity_core.accounts(id) ON DELETE CASCADE,
    CONSTRAINT uk_sessions_token_hash UNIQUE (token_hash)
);

CREATE INDEX IF NOT EXISTS idx_sessions_account_id ON identity_core.refresh_sessions(account_id);
CREATE INDEX IF NOT EXISTS idx_sessions_active ON identity_core.refresh_sessions(account_id)
    WHERE revoked_at IS NULL;

-- 3. TABLAS DE INFRAESTRUCTURA (identity_infra)

-- Patrón Transactional Outbox para publicación confiable a RabbitMQ
CREATE TABLE IF NOT EXISTS identity_infra.outbox_messages (
    id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
    aggregate_type VARCHAR(64) NOT NULL,
    aggregate_id VARCHAR(64) NOT NULL,
    event_type VARCHAR(128) NOT NULL,
    payload JSONB NOT NULL,
    attempts INT NOT NULL DEFAULT 0,
    published_at TIMESTAMP WITH TIME ZONE NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_identity_outbox_pending ON identity_infra.outbox_messages(created_at ASC)
    WHERE published_at IS NULL;

-- Patrón Idempotent Inbox para deduplicación de eventos entrantes
CREATE TABLE IF NOT EXISTS identity_infra.inbox_events (
    event_id UUID PRIMARY KEY,
    event_type VARCHAR(128) NOT NULL,
    processed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- PRIVILEGIOS MINIMOS (Regla 05 s2.3): el rol de runtime solo ejecuta DML
-- ==============================================================================
GRANT USAGE ON SCHEMA identity_core, identity_infra, extensions TO identity_app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA identity_core TO identity_app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA identity_infra TO identity_app_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA identity_core GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO identity_app_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA identity_infra GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO identity_app_user;
ALTER ROLE identity_app_user SET search_path = identity_core, identity_infra, extensions;
