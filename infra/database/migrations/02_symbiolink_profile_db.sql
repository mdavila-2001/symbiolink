-- ==============================================================================
-- DATABASE: symbiolink_profile_db (NeonDB PostgreSQL 16+)
-- SERVICIO: ms-profile (Java 21 + Spring Boot 3)
-- PATRÓN: Database-per-Service, Multi-Schema, Anti-IDOR (id, account_id)
-- CONCURRENCIA: Bloqueo Pesimista en cuota de perfiles (SELECT ... FOR UPDATE)
-- ==============================================================================

-- 1. EXTENSIONES Y ESQUEMAS
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE SCHEMA IF NOT EXISTS profile_core;
CREATE SCHEMA IF NOT EXISTS profile_infra;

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
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'profile_app_user') THEN
        CREATE ROLE profile_app_user NOLOGIN;
    END IF;
END $$;

-- 2. TABLAS DE DOMINIO (profile_core)

-- Perfiles de usuario (Soporte 1:N por cuenta)
CREATE TABLE IF NOT EXISTS profile_core.profiles (
    id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
    account_id UUID NOT NULL,
    username VARCHAR(30) NULL, -- NULL en estado PENDING antes de ClaimUsername
    display_name VARCHAR(128) NOT NULL DEFAULT 'Nuevo Perfil',
    bio VARCHAR(250) NULL,
    avatar_url VARCHAR(1024) NULL,
    theme_id VARCHAR(64) NOT NULL DEFAULT 'minimal',
    hide_branding BOOLEAN NOT NULL DEFAULT FALSE,
    status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uk_profiles_username UNIQUE (username),
    CONSTRAINT ck_profiles_username_format CHECK (username IS NULL OR username ~ '^[a-z0-9_-]{3,30}$'),
    CONSTRAINT ck_profiles_status CHECK (status IN ('PENDING', 'ACTIVE', 'SUSPENDED'))
);

CREATE INDEX IF NOT EXISTS idx_profiles_account_lookup ON profile_core.profiles(account_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_profiles_theme_active ON profile_core.profiles(theme_id) WHERE status = 'ACTIVE';

-- Enlaces directos del perfil
CREATE TABLE IF NOT EXISTS profile_core.links (
    id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
    profile_id UUID NOT NULL,
    title VARCHAR(128) NOT NULL,
    subtitle VARCHAR(160) NULL,
    url VARCHAR(2048) NOT NULL,
    icon_url VARCHAR(1024) NULL,
    sort_order INT NOT NULL DEFAULT 0,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    schedule_start TIMESTAMP WITH TIME ZONE NULL,
    schedule_end TIMESTAMP WITH TIME ZONE NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_links_profile FOREIGN KEY (profile_id)
        REFERENCES profile_core.profiles(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_links_profile_order ON profile_core.links(profile_id, sort_order ASC);
CREATE INDEX IF NOT EXISTS idx_links_active_schedule ON profile_core.links(profile_id, active)
    WHERE schedule_start IS NOT NULL OR schedule_end IS NOT NULL;

-- Bases ya creadas: CREATE TABLE IF NOT EXISTS no agrega columnas, asi que se declara aqui (idempotente).
ALTER TABLE profile_core.links ADD COLUMN IF NOT EXISTS subtitle VARCHAR(160) NULL;
ALTER TABLE profile_core.links ADD COLUMN IF NOT EXISTS source_code VARCHAR(64) NULL;
ALTER TABLE profile_core.links ADD COLUMN IF NOT EXISTS icon_key VARCHAR(64) NULL;

-- Árbol de bloques de contenido (Patrón Composite GoF)
CREATE TABLE IF NOT EXISTS profile_core.content_blocks (
    id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
    profile_id UUID NOT NULL,
    parent_block_id UUID NULL,
    type VARCHAR(32) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    configuration JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_blocks_profile FOREIGN KEY (profile_id)
        REFERENCES profile_core.profiles(id) ON DELETE CASCADE,
    CONSTRAINT fk_blocks_parent FOREIGN KEY (parent_block_id)
        REFERENCES profile_core.content_blocks(id) ON DELETE CASCADE,
    CONSTRAINT ck_blocks_type CHECK (type IN ('LINK', 'HEADER', 'SOCIALS_GROUP', 'MEDIA_EMBED', 'CONTAINER', 'CONTACT', 'DIVIDER'))
);

ALTER TABLE profile_core.content_blocks DROP CONSTRAINT IF EXISTS ck_blocks_type;
ALTER TABLE profile_core.content_blocks
    ADD CONSTRAINT ck_blocks_type CHECK (type IN ('LINK', 'HEADER', 'SOCIALS_GROUP', 'MEDIA_EMBED', 'CONTAINER', 'CONTACT', 'DIVIDER'));

CREATE INDEX IF NOT EXISTS idx_blocks_profile_sort ON profile_core.content_blocks(profile_id, sort_order ASC);
-- /go/{id} busca una red social por su id dentro del JSON del bloque: sin este indice recorre todos los perfiles.
CREATE INDEX IF NOT EXISTS idx_blocks_socials_gin ON profile_core.content_blocks
    USING GIN (configuration jsonb_path_ops) WHERE type = 'SOCIALS_GROUP';

-- Proyección local de derechos y cuotas del plan (Event-Driven Read Model)
CREATE TABLE IF NOT EXISTS profile_core.entitlements_projections (
    account_id UUID PRIMARY KEY,
    tier VARCHAR(32) NOT NULL DEFAULT 'BASICO',
    max_profiles INT NOT NULL DEFAULT 1,
    max_active_links INT NOT NULL DEFAULT 5,
    max_custom_templates INT NOT NULL DEFAULT 0,
    premium_templates BOOLEAN NOT NULL DEFAULT FALSE,
    remove_branding BOOLEAN NOT NULL DEFAULT FALSE,
    scheduled_links BOOLEAN NOT NULL DEFAULT FALSE,
    advanced_analytics BOOLEAN NOT NULL DEFAULT FALSE,
    version BIGINT NOT NULL DEFAULT 0,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT ck_entitlements_max_profiles CHECK (max_profiles >= 1),
    CONSTRAINT ck_entitlements_max_links CHECK (max_active_links = -1 OR max_active_links >= 1),
    CONSTRAINT ck_entitlements_max_custom CHECK (max_custom_templates = -1 OR max_custom_templates >= 0)
);

-- Bases ya creadas conservan el CHECK antiguo (>= 1): se reemplaza para admitir -1 (ilimitado).
ALTER TABLE profile_core.entitlements_projections DROP CONSTRAINT IF EXISTS ck_entitlements_max_links;
ALTER TABLE profile_core.entitlements_projections
    ADD CONSTRAINT ck_entitlements_max_links CHECK (max_active_links = -1 OR max_active_links >= 1);

ALTER TABLE profile_core.entitlements_projections
    ADD COLUMN IF NOT EXISTS max_custom_templates INT NOT NULL DEFAULT 0;
ALTER TABLE profile_core.entitlements_projections DROP CONSTRAINT IF EXISTS ck_entitlements_max_custom;
ALTER TABLE profile_core.entitlements_projections
    ADD CONSTRAINT ck_entitlements_max_custom CHECK (max_custom_templates = -1 OR max_custom_templates >= 0);

-- Migración idempotente de código de plan ENTERPRISE -> ULTRA (Opción B) y cuota custom
UPDATE profile_core.entitlements_projections
SET tier = 'ULTRA'
WHERE tier = 'ENTERPRISE';

UPDATE profile_core.entitlements_projections
SET max_custom_templates = CASE
    WHEN UPPER(tier) = 'ULTRA' THEN 5
    WHEN UPPER(tier) = 'PRO' THEN 1
    ELSE 0
END
WHERE max_custom_templates = 0 AND UPPER(tier) IN ('PRO', 'ULTRA');

-- Diseños personalizables tipo Canva por cuenta (cuota 0 / 1 / 5 según plan)
CREATE TABLE IF NOT EXISTS profile_core.custom_templates (
    id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
    account_id UUID NOT NULL,
    name VARCHAR(80) NOT NULL,
    base_template_id VARCHAR(64) NOT NULL DEFAULT 'minimal',
    tokens JSONB NOT NULL DEFAULT '{}'::jsonb,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT ck_custom_templates_name CHECK (char_length(trim(name)) >= 2)
);

CREATE INDEX IF NOT EXISTS idx_custom_templates_account_active
    ON profile_core.custom_templates (account_id, active, updated_at DESC);

ALTER TABLE profile_core.profiles
    ADD COLUMN IF NOT EXISTS custom_template_id UUID NULL;

DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_profiles_custom_template'
    ) THEN
        ALTER TABLE profile_core.profiles
            ADD CONSTRAINT fk_profiles_custom_template FOREIGN KEY (custom_template_id)
                REFERENCES profile_core.custom_templates(id) ON DELETE SET NULL;
    END IF;
END $$;

-- Proyección local de políticas de templates (T-05.2)
CREATE TABLE IF NOT EXISTS profile_core.template_policies (
    theme_id VARCHAR(64) PRIMARY KEY,
    is_premium BOOLEAN NOT NULL DEFAULT FALSE,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    version BIGINT NOT NULL DEFAULT 1,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT ck_template_policies_version CHECK (version >= 1)
);

-- Poblado inicial idempotente alineado con 06_symbiolink_template_mongo.js (sin sobrescribir eventos más recientes)
INSERT INTO profile_core.template_policies (theme_id, is_premium, active, version) VALUES
('minimal', FALSE, TRUE, 1),
('dark', FALSE, TRUE, 1),
('creator', TRUE, TRUE, 1),
('professional', TRUE, TRUE, 1),
('obsidian-neon', TRUE, TRUE, 1),
('sunset-editorial', TRUE, TRUE, 1),
('glass-aurora', TRUE, TRUE, 1),
('studio-mono', TRUE, TRUE, 1)
ON CONFLICT (theme_id) DO NOTHING;

-- Catálogo persistente de fuentes y plataformas de enlaces (reemplaza enums/listas hardcodeadas)
CREATE TABLE IF NOT EXISTS profile_core.link_sources (
    id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
    code VARCHAR(64) NOT NULL,
    name VARCHAR(80) NOT NULL,
    category VARCHAR(32) NOT NULL,
    icon_key VARCHAR(64) NOT NULL,
    icon_url VARCHAR(1024) NULL,
    base_url VARCHAR(512) NOT NULL DEFAULT 'https://',
    url_placeholder VARCHAR(512) NOT NULL,
    brand_color VARCHAR(16) NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uk_link_sources_code UNIQUE (code),
    CONSTRAINT ck_link_sources_code CHECK (code ~ '^[a-z0-9][a-z0-9_-]{0,63}$'),
    CONSTRAINT ck_link_sources_category CHECK (
        category IN ('SOCIAL', 'PORTFOLIO', 'DEV', 'MUSIC', 'DESIGN', 'VIDEO', 'MESSAGING', 'OTHER')
    )
);

CREATE INDEX IF NOT EXISTS idx_link_sources_active_order
    ON profile_core.link_sources (active, sort_order ASC, name ASC);

INSERT INTO profile_core.link_sources (
    code, name, category, icon_key, icon_url, base_url, url_placeholder, brand_color, active, sort_order
) VALUES
('facebook', 'Facebook', 'SOCIAL', 'facebook', NULL, 'https://facebook.com/', 'https://facebook.com/tu-pagina', '#1877F2', TRUE, 10),
('github', 'GitHub', 'DEV', 'github', NULL, 'https://github.com/', 'https://github.com/tu-usuario', '#181717', TRUE, 20),
('portfolio', 'Portafolio', 'PORTFOLIO', 'briefcase', NULL, 'https://', 'https://tu-portafolio.dev', '#0F766E', TRUE, 30),
('spotify', 'Spotify', 'MUSIC', 'spotify', NULL, 'https://open.spotify.com/', 'https://open.spotify.com/artist/tu-id', '#1DB954', TRUE, 40),
('behance', 'Behance', 'DESIGN', 'behance', NULL, 'https://www.behance.net/', 'https://www.behance.net/tu-perfil', '#1769FF', TRUE, 50),
('youtube', 'YouTube', 'VIDEO', 'youtube', NULL, 'https://youtube.com/', 'https://youtube.com/@tu-canal', '#FF0000', TRUE, 60),
('snapchat', 'Snapchat', 'SOCIAL', 'snapchat', NULL, 'https://snapchat.com/add/', 'https://snapchat.com/add/tu-usuario', '#FFFC00', TRUE, 70),
('x', 'X (Twitter)', 'SOCIAL', 'x', NULL, 'https://x.com/', 'https://x.com/tu-usuario', '#111827', TRUE, 80),
('instagram', 'Instagram', 'SOCIAL', 'instagram', NULL, 'https://instagram.com/', 'https://instagram.com/tu-usuario', '#E4405F', TRUE, 90),
('tiktok', 'TikTok', 'VIDEO', 'tiktok', NULL, 'https://www.tiktok.com/@', 'https://www.tiktok.com/@tu-usuario', '#111827', TRUE, 100),
('linkedin', 'LinkedIn', 'PORTFOLIO', 'linkedin', NULL, 'https://www.linkedin.com/in/', 'https://www.linkedin.com/in/tu-perfil', '#0A66C2', TRUE, 110),
('twitch', 'Twitch', 'VIDEO', 'twitch', NULL, 'https://twitch.tv/', 'https://twitch.tv/tu-canal', '#9146FF', TRUE, 120),
('whatsapp', 'WhatsApp', 'MESSAGING', 'whatsapp', NULL, 'https://wa.me/', 'https://wa.me/59170000000', '#25D366', TRUE, 130),
('discord', 'Discord', 'MESSAGING', 'discord', NULL, 'https://discord.gg/', 'https://discord.gg/tu-servidor', '#5865F2', TRUE, 140),
('dribbble', 'Dribbble', 'DESIGN', 'dribbble', NULL, 'https://dribbble.com/', 'https://dribbble.com/tu-usuario', '#EA4C89', TRUE, 150),
('website', 'Sitio Web', 'OTHER', 'globe', NULL, 'https://', 'https://tu-sitio.com', '#2563EB', TRUE, 160)
ON CONFLICT (code) DO NOTHING;

-- 3. TABLAS DE INFRAESTRUCTURA (profile_infra)

CREATE TABLE IF NOT EXISTS profile_infra.outbox_messages (
    id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
    aggregate_type VARCHAR(64) NOT NULL,
    aggregate_id VARCHAR(64) NOT NULL,
    event_type VARCHAR(128) NOT NULL,
    payload JSONB NOT NULL,
    attempts INT NOT NULL DEFAULT 0,
    published_at TIMESTAMP WITH TIME ZONE NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_profile_outbox_pending ON profile_infra.outbox_messages(created_at ASC)
    WHERE published_at IS NULL;

CREATE TABLE IF NOT EXISTS profile_infra.inbox_events (
    event_id UUID PRIMARY KEY,
    event_type VARCHAR(128) NOT NULL,
    processed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- PRIVILEGIOS MINIMOS (Regla 05 s2.3): el rol de runtime solo ejecuta DML
-- ==============================================================================
GRANT USAGE ON SCHEMA profile_core, profile_infra, extensions TO profile_app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA profile_core TO profile_app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA profile_infra TO profile_app_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA profile_core GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO profile_app_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA profile_infra GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO profile_app_user;
ALTER ROLE profile_app_user SET search_path = profile_core, profile_infra, extensions;
