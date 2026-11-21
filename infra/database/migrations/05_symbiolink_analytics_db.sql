-- ==============================================================================
-- DATABASE: symbiolink_analytics_db (NeonDB PostgreSQL 16+)
-- SERVICIO: ms-analytics (NestJS 10+ + TypeScript)
-- PATRÓN: Database-per-Service, CQRS Read Model, Ingestión asíncrona (202 Accepted)
-- RENDIMIENTO: Tablas de Rollup diario O(1) para consultas sin agregación en caliente
-- ==============================================================================

-- 1. EXTENSIONES Y ESQUEMAS
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE SCHEMA IF NOT EXISTS analytics_raw;
CREATE SCHEMA IF NOT EXISTS analytics_cqrs;
CREATE SCHEMA IF NOT EXISTS analytics_infra;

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
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'analytics_app_user') THEN
        CREATE ROLE analytics_app_user NOLOGIN;
    END IF;
END $$;

-- 2. TABLAS DE MAPEO Y CQRS (analytics_cqrs)

-- Mapeo 1:N entre cuentas y perfiles para autorizar lecturas analíticas del propietario
CREATE TABLE IF NOT EXISTS analytics_cqrs.account_profile_mappings (
    profile_id UUID PRIMARY KEY,
    account_id UUID NOT NULL,
    username VARCHAR(30) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_analytics_mappings_account
    ON analytics_cqrs.account_profile_mappings (account_id);

-- Rollup diario consolidado de visitas por perfil
CREATE TABLE IF NOT EXISTS analytics_cqrs.daily_profile_rollups (
    profile_id UUID NOT NULL,
    date DATE NOT NULL,
    total_visits BIGINT NOT NULL DEFAULT 0,
    unique_visitors BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (profile_id, date)
);

CREATE INDEX IF NOT EXISTS idx_profile_rollups_date ON analytics_cqrs.daily_profile_rollups (date DESC);

-- Rollup diario consolidado de clics por enlace (estándar LINK o red social SOCIAL)
CREATE TABLE IF NOT EXISTS analytics_cqrs.daily_link_rollups (
    link_id UUID NOT NULL,
    profile_id UUID NOT NULL,
    target_type VARCHAR(16) NOT NULL DEFAULT 'LINK',
    date DATE NOT NULL,
    total_clicks BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (link_id, date),
    CONSTRAINT ck_daily_link_rollups_target_type CHECK (target_type IN ('LINK', 'SOCIAL'))
);

ALTER TABLE analytics_cqrs.daily_link_rollups
    ADD COLUMN IF NOT EXISTS target_type VARCHAR(16) NOT NULL DEFAULT 'LINK';
ALTER TABLE analytics_cqrs.daily_link_rollups
    DROP CONSTRAINT IF EXISTS ck_daily_link_rollups_target_type;
ALTER TABLE analytics_cqrs.daily_link_rollups
    ADD CONSTRAINT ck_daily_link_rollups_target_type CHECK (target_type IN ('LINK', 'SOCIAL'));

CREATE INDEX IF NOT EXISTS idx_link_rollups_profile ON analytics_cqrs.daily_link_rollups (profile_id, date DESC);

-- Proyección local de capacidades del plan para limitar rangos de consulta en servidor (T-05.S2)
CREATE TABLE IF NOT EXISTS analytics_cqrs.account_entitlements (
    account_id UUID PRIMARY KEY,
    plan_code VARCHAR(32) NOT NULL DEFAULT 'BASICO',
    advanced_analytics BOOLEAN NOT NULL DEFAULT FALSE,
    version BIGINT NOT NULL DEFAULT 0,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

UPDATE analytics_cqrs.account_entitlements
   SET plan_code = 'ULTRA'
 WHERE UPPER(plan_code) = 'ENTERPRISE';

-- 3. TABLAS DE EVENTOS CRUDOS / INGESTA (analytics_raw)

CREATE TABLE IF NOT EXISTS analytics_raw.profile_visits (
    id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
    profile_id UUID NOT NULL,
    referrer VARCHAR(512) NULL,
    user_agent VARCHAR(512) NULL,
    country_code VARCHAR(2) NULL,
    device_type VARCHAR(32) NULL,
    visited_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_visits_profile_date ON analytics_raw.profile_visits(profile_id, visited_at DESC);

CREATE TABLE IF NOT EXISTS analytics_raw.link_clicks (
    id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
    link_id UUID NOT NULL,
    profile_id UUID NOT NULL,
    target_type VARCHAR(16) NOT NULL DEFAULT 'LINK',
    referrer VARCHAR(512) NULL,
    user_agent VARCHAR(512) NULL,
    clicked_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_link_clicks_target_type CHECK (target_type IN ('LINK', 'SOCIAL'))
);

ALTER TABLE analytics_raw.link_clicks
    ADD COLUMN IF NOT EXISTS target_type VARCHAR(16) NOT NULL DEFAULT 'LINK';
ALTER TABLE analytics_raw.link_clicks
    DROP CONSTRAINT IF EXISTS ck_link_clicks_target_type;
ALTER TABLE analytics_raw.link_clicks
    ADD CONSTRAINT ck_link_clicks_target_type CHECK (target_type IN ('LINK', 'SOCIAL'));

CREATE INDEX IF NOT EXISTS idx_clicks_link_date ON analytics_raw.link_clicks(link_id, clicked_at DESC);

-- 4. TABLAS DE INFRAESTRUCTURA (analytics_infra)

CREATE TABLE IF NOT EXISTS analytics_infra.outbox_messages (
    id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
    aggregate_type VARCHAR(64) NOT NULL,
    aggregate_id VARCHAR(64) NOT NULL,
    event_type VARCHAR(128) NOT NULL,
    payload JSONB NOT NULL,
    attempts INT NOT NULL DEFAULT 0,
    published_at TIMESTAMP WITH TIME ZONE NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_analytics_outbox_pending ON analytics_infra.outbox_messages(created_at ASC)
    WHERE published_at IS NULL;

CREATE TABLE IF NOT EXISTS analytics_infra.inbox_events (
    event_id UUID PRIMARY KEY,
    event_type VARCHAR(128) NOT NULL,
    processed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- PRIVILEGIOS MINIMOS (Regla 05 s2.3): el rol de runtime solo ejecuta DML
-- ==============================================================================
GRANT USAGE ON SCHEMA analytics_raw, analytics_cqrs, analytics_infra, extensions TO analytics_app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA analytics_raw TO analytics_app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA analytics_cqrs TO analytics_app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA analytics_infra TO analytics_app_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA analytics_raw GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO analytics_app_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA analytics_cqrs GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO analytics_app_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA analytics_infra GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO analytics_app_user;
ALTER ROLE analytics_app_user SET search_path = analytics_raw, analytics_cqrs, analytics_infra, extensions;
