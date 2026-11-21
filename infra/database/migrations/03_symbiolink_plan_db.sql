-- ==============================================================================
-- DATABASE: symbiolink_plan_db (NeonDB PostgreSQL 16+)
-- SERVICIO: ms-plan (Python 3.12 + Django Clean / DRF)
-- PATRÓN: Database-per-Service, Multi-Schema, Feature Entitlements Authority
-- ==============================================================================

-- 1. EXTENSIONES Y ESQUEMAS
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE SCHEMA IF NOT EXISTS plan_core;
CREATE SCHEMA IF NOT EXISTS plan_infra;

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
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'plan_app_user') THEN
        CREATE ROLE plan_app_user NOLOGIN;
    END IF;
END $$;

-- 2. TABLAS DE DOMINIO (plan_core)

-- Catálogo de definiciones de planes
CREATE TABLE IF NOT EXISTS plan_core.plan_definitions (
    id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
    code VARCHAR(32) NOT NULL,
    name VARCHAR(64) NOT NULL,
    description VARCHAR(255) NULL,
    price NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uk_plan_code UNIQUE (code),
    CONSTRAINT ck_plan_code CHECK (code IN ('BASICO', 'PRO', 'ULTRA'))
);

-- Matriz de características y cuotas por plan
CREATE TABLE IF NOT EXISTS plan_core.plan_features (
    id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
    plan_definition_id UUID NOT NULL,
    code VARCHAR(64) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    limit_value INT NULL, -- NULL indica ilimitado

    CONSTRAINT fk_features_plan FOREIGN KEY (plan_definition_id)
        REFERENCES plan_core.plan_definitions(id) ON DELETE CASCADE,
    CONSTRAINT uk_plan_feature UNIQUE (plan_definition_id, code),
    CONSTRAINT ck_plan_features_code CHECK (
        code IN (
            'MAX_PROFILES',
            'MAX_ACTIVE_LINKS',
            'PREMIUM_TEMPLATES',
            'REMOVE_BRANDING',
            'SCHEDULED_LINKS',
            'ADVANCED_ANALYTICS',
            'MAX_CUSTOM_TEMPLATES'
        )
    )
);

-- Suscripciones activas por cuenta (1:1 Cuenta a Suscripción)
CREATE TABLE IF NOT EXISTS plan_core.subscriptions (
    id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
    account_id UUID NOT NULL,
    plan_definition_id UUID NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    current_period_start TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    current_period_end TIMESTAMP WITH TIME ZONE NULL,
    cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE,
    past_due_since TIMESTAMP WITH TIME ZONE NULL,
    last_payment_id UUID NULL,
    last_payment_occurred_at TIMESTAMP WITH TIME ZONE NULL,
    last_event_occurred_at TIMESTAMP WITH TIME ZONE NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uk_subscriptions_account UNIQUE (account_id),
    CONSTRAINT fk_subscriptions_plan FOREIGN KEY (plan_definition_id)
        REFERENCES plan_core.plan_definitions(id),
    CONSTRAINT ck_subscriptions_status CHECK (status IN ('ACTIVE', 'PAST_DUE', 'CANCELED', 'EXPIRED'))
);

ALTER TABLE plan_core.subscriptions
    ADD COLUMN IF NOT EXISTS cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE plan_core.subscriptions
    ADD COLUMN IF NOT EXISTS past_due_since TIMESTAMP WITH TIME ZONE NULL;
ALTER TABLE plan_core.subscriptions
    ADD COLUMN IF NOT EXISTS last_payment_id UUID NULL;
ALTER TABLE plan_core.subscriptions
    ADD COLUMN IF NOT EXISTS last_payment_occurred_at TIMESTAMP WITH TIME ZONE NULL;
ALTER TABLE plan_core.subscriptions
    ADD COLUMN IF NOT EXISTS last_event_occurred_at TIMESTAMP WITH TIME ZONE NULL;

DROP INDEX IF EXISTS plan_core.idx_subscriptions_account;

-- Migración idempotente de código de plan ENTERPRISE -> ULTRA (Opción B) y cuota MAX_CUSTOM_TEMPLATES
ALTER TABLE plan_core.plan_definitions DROP CONSTRAINT IF EXISTS ck_plan_code;
UPDATE plan_core.plan_definitions
SET code = 'ULTRA',
    name = 'Plan Ultra',
    description = 'Capacidad avanzada con hasta 20 perfiles, enlaces ilimitados, 5 diseños Canva y analítica avanzada'
WHERE code = 'ENTERPRISE'
  AND NOT EXISTS (SELECT 1 FROM plan_core.plan_definitions WHERE code = 'ULTRA');
ALTER TABLE plan_core.plan_definitions
    ADD CONSTRAINT ck_plan_code CHECK (code IN ('BASICO', 'PRO', 'ULTRA'));

ALTER TABLE plan_core.plan_features DROP CONSTRAINT IF EXISTS ck_plan_features_code;
ALTER TABLE plan_core.plan_features
    ADD CONSTRAINT ck_plan_features_code CHECK (
        code IN (
            'MAX_PROFILES',
            'MAX_ACTIVE_LINKS',
            'PREMIUM_TEMPLATES',
            'REMOVE_BRANDING',
            'SCHEDULED_LINKS',
            'ADVANCED_ANALYTICS',
            'MAX_CUSTOM_TEMPLATES'
        )
    );

-- 3. SEED DATA INICIAL DETERMINISTA
INSERT INTO plan_core.plan_definitions (id, code, name, description, price, currency, is_active) VALUES
('11111111-1111-1111-1111-111111111111', 'BASICO', 'Plan Básico', 'Plan gratuito con funcionalidades esenciales', 0.00, 'USD', TRUE),
('22222222-2222-2222-2222-222222222222', 'PRO', 'Plan Profesional', 'Funcionalidades avanzadas, múltiples perfiles y analítica', 9.99, 'USD', TRUE),
('33333333-3333-3333-3333-333333333333', 'ULTRA', 'Plan Ultra', 'Capacidad avanzada con hasta 20 perfiles, enlaces ilimitados, 5 diseños Canva y analítica avanzada', 29.99, 'USD', TRUE)
ON CONFLICT (code) DO NOTHING;

INSERT INTO plan_core.plan_features (plan_definition_id, code, enabled, limit_value) VALUES
-- Plan Básico: 1 perfil, 5 links, 0 diseños Canva personalizables, sin extras
('11111111-1111-1111-1111-111111111111', 'MAX_PROFILES', TRUE, 1),
('11111111-1111-1111-1111-111111111111', 'PREMIUM_TEMPLATES', FALSE, 0),
('11111111-1111-1111-1111-111111111111', 'REMOVE_BRANDING', FALSE, 0),
('11111111-1111-1111-1111-111111111111', 'SCHEDULED_LINKS', FALSE, 0),
('11111111-1111-1111-1111-111111111111', 'ADVANCED_ANALYTICS', FALSE, 0),
('11111111-1111-1111-1111-111111111111', 'MAX_ACTIVE_LINKS', TRUE, 5),
('11111111-1111-1111-1111-111111111111', 'MAX_CUSTOM_TEMPLATES', FALSE, 0),

-- Plan PRO: 10 perfiles, links ilimitados (NULL), 1 diseño Canva personalizable
('22222222-2222-2222-2222-222222222222', 'MAX_PROFILES', TRUE, 10),
('22222222-2222-2222-2222-222222222222', 'MAX_ACTIVE_LINKS', TRUE, NULL),
('22222222-2222-2222-2222-222222222222', 'PREMIUM_TEMPLATES', TRUE, NULL),
('22222222-2222-2222-2222-222222222222', 'REMOVE_BRANDING', TRUE, NULL),
('22222222-2222-2222-2222-222222222222', 'SCHEDULED_LINKS', TRUE, NULL),
('22222222-2222-2222-2222-222222222222', 'ADVANCED_ANALYTICS', TRUE, NULL),
('22222222-2222-2222-2222-222222222222', 'MAX_CUSTOM_TEMPLATES', TRUE, 1),

-- Plan ULTRA: 20 perfiles, links ilimitados (NULL), 5 diseños Canva personalizables
('33333333-3333-3333-3333-333333333333', 'MAX_PROFILES', TRUE, 20),
('33333333-3333-3333-3333-333333333333', 'MAX_ACTIVE_LINKS', TRUE, NULL),
('33333333-3333-3333-3333-333333333333', 'PREMIUM_TEMPLATES', TRUE, NULL),
('33333333-3333-3333-3333-333333333333', 'REMOVE_BRANDING', TRUE, NULL),
('33333333-3333-3333-3333-333333333333', 'SCHEDULED_LINKS', TRUE, NULL),
('33333333-3333-3333-3333-333333333333', 'ADVANCED_ANALYTICS', TRUE, NULL),
('33333333-3333-3333-3333-333333333333', 'MAX_CUSTOM_TEMPLATES', TRUE, 5)
ON CONFLICT (plan_definition_id, code) DO UPDATE
SET enabled = EXCLUDED.enabled, limit_value = EXCLUDED.limit_value;

-- 4. TABLAS DE INFRAESTRUCTURA (plan_infra)

CREATE TABLE IF NOT EXISTS plan_infra.outbox_messages (
    id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
    aggregate_type VARCHAR(64) NOT NULL,
    aggregate_id VARCHAR(64) NOT NULL,
    event_type VARCHAR(128) NOT NULL,
    payload JSONB NOT NULL,
    attempts INT NOT NULL DEFAULT 0,
    published_at TIMESTAMP WITH TIME ZONE NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_plan_outbox_pending ON plan_infra.outbox_messages(created_at ASC)
    WHERE published_at IS NULL;

CREATE TABLE IF NOT EXISTS plan_infra.inbox_events (
    event_id UUID PRIMARY KEY,
    event_type VARCHAR(128) NOT NULL,
    payment_id UUID NULL,
    processed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE plan_infra.inbox_events
    ADD COLUMN IF NOT EXISTS payment_id UUID NULL;

CREATE INDEX IF NOT EXISTS idx_plan_inbox_payment_id ON plan_infra.inbox_events(payment_id)
    WHERE payment_id IS NOT NULL;

-- Difusion de limites por revision (T-04.11): el cambio de limites sube la revision del plan y cada
-- suscripcion recuerda la ultima revision ya difundida, asi la difusion es reanudable sin cursor.
ALTER TABLE plan_core.plan_definitions
    ADD COLUMN IF NOT EXISTS limits_revision BIGINT NOT NULL DEFAULT 0;

ALTER TABLE plan_core.subscriptions
    ADD COLUMN IF NOT EXISTS limits_revision_broadcast BIGINT NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_subscriptions_limits_pending
    ON plan_core.subscriptions(plan_definition_id, limits_revision_broadcast, account_id);

-- Auditoria durable de quien cambio que y cuando (sin datos personales: solo ids y valores).
CREATE TABLE IF NOT EXISTS plan_infra.plan_limit_changes (
    id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
    tier VARCHAR(32) NOT NULL,
    revision BIGINT NOT NULL,
    admin_account_id UUID NOT NULL,
    previous_max_profiles INT NULL,
    previous_max_active_links INT NULL,
    previous_max_custom_templates INT NULL,
    new_max_profiles INT NOT NULL,
    new_max_active_links INT NULL,
    new_max_custom_templates INT NULL,
    changed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_plan_limit_changes_tier_revision UNIQUE (tier, revision)
);

ALTER TABLE plan_infra.plan_limit_changes
    ADD COLUMN IF NOT EXISTS previous_max_custom_templates INT NULL;
ALTER TABLE plan_infra.plan_limit_changes
    ADD COLUMN IF NOT EXISTS new_max_custom_templates INT NULL;
UPDATE plan_infra.plan_limit_changes SET tier = 'ULTRA' WHERE tier = 'ENTERPRISE';

-- ==============================================================================
-- PRIVILEGIOS MINIMOS (Regla 05 s2.3): el rol de runtime solo ejecuta DML
-- ==============================================================================
GRANT USAGE ON SCHEMA plan_core, plan_infra, extensions TO plan_app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA plan_core TO plan_app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA plan_infra TO plan_app_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA plan_core GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO plan_app_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA plan_infra GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO plan_app_user;
ALTER ROLE plan_app_user SET search_path = plan_core, plan_infra, extensions;
