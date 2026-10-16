-- ==============================================================================
-- DATABASE: symbio_identity_db (NeonDB PostgreSQL 16+)
-- SERVICIO: ms-identity (Java 21 + Spring Boot 3)
-- PATRÓN: Database-per-Service, Multi-Schema (*_core, *_infra, extensions)
-- SEGURIDAD: Zero-Trust, Argon2id/Bcrypt hash, esquemas aislados, rol DML
-- ==============================================================================

-- 1. EXTENSIONES Y ESQUEMAS
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE SCHEMA IF NOT EXISTS identity_core;
CREATE SCHEMA IF NOT EXISTS identity_infra;

-- Habilitar extensión en esquema extensions (aislado de public)
CREATE EXTENSION IF NOT EXISTS "pgcrypto" SCHEMA extensions;

-- Revocar privilegios en esquema public por seguridad Zero-Trust
REVOKE ALL ON SCHEMA public FROM PUBLIC;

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

CREATE INDEX IF NOT EXISTS idx_accounts_email ON identity_core.accounts(email);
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
