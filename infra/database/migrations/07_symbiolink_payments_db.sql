-- ==============================================================================
-- DATABASE: symbiolink_payments_db (NeonDB PostgreSQL 16+)
-- SERVICIO: ms-payments (Java 27 + Spring Boot 4.x, hexagonal)
-- PATRÓN: Database-per-Service, Multi-Schema, Transactional Outbox, Webhook Idempotente
-- SEGURIDAD: sin datos de tarjeta (checkout alojado), dinero en enteros, rol de runtime sin DELETE
-- ==============================================================================

-- 1. EXTENSIONES Y ESQUEMAS
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE SCHEMA IF NOT EXISTS payments_core;
CREATE SCHEMA IF NOT EXISTS payments_infra;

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
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'payments_app_user') THEN
        CREATE ROLE payments_app_user NOLOGIN;
    END IF;
END $$;

-- 2. TABLAS DE DOMINIO (payments_core)

-- Un intento de pago de suscripcion: una cuenta paga el cambio a un plan de pago.
-- Esta tabla NO guarda numeros de tarjeta ni datos de pago: el cobro ocurre en el checkout alojado de la
-- pasarela y aqui solo quedan sus identificadores. El estado de la suscripcion (ACTIVE, PAST_DUE...) es de ms-plan.
CREATE TABLE IF NOT EXISTS payments_core.payments (
    id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
    account_id UUID NOT NULL,
    plan_code VARCHAR(32) NOT NULL,
    -- Dinero en la unidad minima de la moneda (centavos): sin decimales ni redondeos. 999 = USD 9.99.
    amount_minor BIGINT NOT NULL,
    -- Importe efectivamente devuelto en centavos cuando el pago pasa a REFUNDED (US-17).
    refunded_amount_minor BIGINT NULL,
    currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    -- MONTHLY o ANNUAL: define el monto y el periodo que ms-plan activa. Se guarda, no se deduce del monto.
    billing_period VARCHAR(8) NOT NULL DEFAULT 'MONTHLY',
    status VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    provider VARCHAR(32) NOT NULL,
    provider_session_id VARCHAR(255) NULL,
    provider_payment_id VARCHAR(255) NULL,
    checkout_url VARCHAR(2048) NULL,
    -- Clave que envia el cliente para que reintentar "pagar" no cree un segundo cobro.
    idempotency_key VARCHAR(64) NOT NULL,
    failure_code VARCHAR(64) NULL,
    -- Bloqueo optimista (@Version de JPA): dos webhooks concurrentes no pisan el mismo pago.
    version BIGINT NOT NULL DEFAULT 0,
    paid_at TIMESTAMP WITH TIME ZONE NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uk_payments_idempotency UNIQUE (account_id, idempotency_key),
    -- Un id de sesion de la pasarela identifica un solo pago (los NULL, aun sin sesion, no chocan).
    CONSTRAINT uk_payments_provider_session UNIQUE (provider, provider_session_id),
    CONSTRAINT ck_payments_plan CHECK (plan_code IN ('PRO', 'ULTRA')),
    CONSTRAINT ck_payments_amount CHECK (amount_minor > 0),
    CONSTRAINT ck_payments_refunded_amount CHECK (refunded_amount_minor IS NULL OR (refunded_amount_minor > 0 AND refunded_amount_minor <= amount_minor)),
    CONSTRAINT ck_payments_billing_period CHECK (billing_period IN ('MONTHLY', 'ANNUAL')),
    CONSTRAINT ck_payments_currency CHECK (currency ~ '^[A-Z]{3}$'),
    CONSTRAINT ck_payments_status CHECK (status IN ('PENDING', 'SUCCEEDED', 'FAILED', 'CANCELED', 'EXPIRED', 'REFUNDED')),
    -- paid_at existe exactamente cuando el dinero llego: SUCCEEDED, o REFUNDED (se cobro y luego se devolvio).
    CONSTRAINT ck_payments_paid_at CHECK ((paid_at IS NOT NULL) = (status IN ('SUCCEEDED', 'REFUNDED')))
);

-- Migracion de una tabla creada con la version anterior (sin billing_period). ADD COLUMN IF NOT EXISTS es
-- idempotente; las filas previas quedan como MONTHLY por el DEFAULT. La restriccion se anade solo si falta.
ALTER TABLE payments_core.payments ADD COLUMN IF NOT EXISTS billing_period VARCHAR(8) NOT NULL DEFAULT 'MONTHLY';
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'payments_core.payments'::regclass AND conname = 'ck_payments_billing_period'
    ) THEN
        ALTER TABLE payments_core.payments
            ADD CONSTRAINT ck_payments_billing_period CHECK (billing_period IN ('MONTHLY', 'ANNUAL'));
    END IF;
END $$;

ALTER TABLE payments_core.payments ADD COLUMN IF NOT EXISTS refunded_amount_minor BIGINT NULL;
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'payments_core.payments'::regclass AND conname = 'ck_payments_refunded_amount'
    ) THEN
        ALTER TABLE payments_core.payments
            ADD CONSTRAINT ck_payments_refunded_amount
            CHECK (refunded_amount_minor IS NULL OR (refunded_amount_minor > 0 AND refunded_amount_minor <= amount_minor));
    END IF;
END $$;

ALTER TABLE payments_core.payments DROP CONSTRAINT IF EXISTS ck_payments_plan;
UPDATE payments_core.payments SET plan_code = 'ULTRA' WHERE plan_code = 'ENTERPRISE';
ALTER TABLE payments_core.payments ADD CONSTRAINT ck_payments_plan CHECK (plan_code IN ('PRO', 'ULTRA'));

-- Una cuenta no puede tener dos cobros abiertos para el mismo plan (doble clic, dos pestanas, reintento).
-- Un pago abandonado debe pasar a EXPIRED o CANCELED para liberar el siguiente intento.
CREATE UNIQUE INDEX IF NOT EXISTS uk_payments_one_pending
    ON payments_core.payments(account_id, plan_code) WHERE status = 'PENDING';
-- Anti-IDOR: toda consulta lleva el account_id; el historial se lee del mas reciente al mas antiguo.
CREATE INDEX IF NOT EXISTS idx_payments_account ON payments_core.payments(account_id, created_at DESC);

-- Registro inmutable de errores de pago e intentos con tarjetas bloqueadas (sin PAN ni CVV en texto plano).
CREATE TABLE IF NOT EXISTS payments_core.payment_error_logs (
    id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
    payment_id UUID NULL REFERENCES payments_core.payments(id),
    account_id UUID NOT NULL,
    card_fingerprint VARCHAR(64) NOT NULL,
    card_last4 VARCHAR(4) NOT NULL,
    card_brand VARCHAR(32) NOT NULL,
    error_code VARCHAR(64) NOT NULL,
    error_message VARCHAR(500) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT ck_payment_error_logs_last4 CHECK (card_last4 ~ '^[0-9]{4}$')
);

CREATE INDEX IF NOT EXISTS idx_payment_error_logs_created ON payments_core.payment_error_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_error_logs_fingerprint ON payments_core.payment_error_logs(card_fingerprint, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_error_logs_last4 ON payments_core.payment_error_logs(card_last4);

-- Estado de bloqueo global por huella de tarjeta (bloqueo cruzado entre cuentas y desbloqueo por ADMIN sin DELETE).
CREATE TABLE IF NOT EXISTS payments_core.blocked_cards (
    id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
    card_fingerprint VARCHAR(64) NOT NULL,
    card_last4 VARCHAR(4) NOT NULL,
    card_brand VARCHAR(32) NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'BLOCKED',
    reason_code VARCHAR(64) NOT NULL,
    reason_message VARCHAR(500) NOT NULL,
    failed_attempts INT NOT NULL DEFAULT 1,
    blocked_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    unblocked_at TIMESTAMP WITH TIME ZONE NULL,
    unblocked_by_admin_id UUID NULL,
    unblock_reason VARCHAR(500) NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uk_blocked_cards_fingerprint UNIQUE (card_fingerprint),
    CONSTRAINT ck_blocked_cards_last4 CHECK (card_last4 ~ '^[0-9]{4}$'),
    CONSTRAINT ck_blocked_cards_status CHECK (status IN ('BLOCKED', 'UNBLOCKED')),
    CONSTRAINT ck_blocked_cards_attempts CHECK (failed_attempts >= 1)
);

CREATE INDEX IF NOT EXISTS idx_blocked_cards_status ON payments_core.blocked_cards(status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_blocked_cards_last4 ON payments_core.blocked_cards(card_last4);

-- 3. TABLAS DE INFRAESTRUCTURA (payments_infra)

-- Eventos que la pasarela envia por webhook. El par (proveedor, id del evento) evita procesar dos veces
-- el mismo evento cuando la pasarela reintenta: INSERT ... ON CONFLICT DO NOTHING.
CREATE TABLE IF NOT EXISTS payments_infra.webhook_events (
    id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
    provider VARCHAR(32) NOT NULL,
    provider_event_id VARCHAR(255) NOT NULL,
    event_type VARCHAR(128) NOT NULL,
    payload JSONB NOT NULL,
    received_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    processed_at TIMESTAMP WITH TIME ZONE NULL,

    CONSTRAINT uk_webhook_provider_event UNIQUE (provider, provider_event_id)
);

CREATE INDEX IF NOT EXISTS idx_webhook_unprocessed ON payments_infra.webhook_events(received_at ASC)
    WHERE processed_at IS NULL;

-- Outbox transaccional: el cambio de estado del pago y su evento (p. ej. payment.succeeded, que ms-plan
-- consume para activar el plan) se escriben en la misma transaccion; un relay los publica en RabbitMQ.
CREATE TABLE IF NOT EXISTS payments_infra.outbox_messages (
    id UUID PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
    aggregate_type VARCHAR(64) NOT NULL,
    aggregate_id VARCHAR(64) NOT NULL,
    event_type VARCHAR(128) NOT NULL,
    payload JSONB NOT NULL,
    attempts INT NOT NULL DEFAULT 0,
    published_at TIMESTAMP WITH TIME ZONE NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_payments_outbox_pending ON payments_infra.outbox_messages(created_at ASC)
    WHERE published_at IS NULL;

-- ==============================================================================
-- PRIVILEGIOS MINIMOS (Regla 05 s2.3): el rol de runtime solo ejecuta DML.
-- Mas estricto que el resto de servicios: un registro de cobro NO se borra (se corrige con un
-- estado nuevo, p. ej. REFUNDED), asi que payments no recibe DELETE. Solo el outbox se purga.
-- ==============================================================================
GRANT USAGE ON SCHEMA payments_core, payments_infra, extensions TO payments_app_user;
GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA payments_core TO payments_app_user;
GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA payments_infra TO payments_app_user;
GRANT DELETE ON payments_infra.outbox_messages TO payments_app_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA payments_core GRANT SELECT, INSERT, UPDATE ON TABLES TO payments_app_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA payments_infra GRANT SELECT, INSERT, UPDATE ON TABLES TO payments_app_user;
ALTER ROLE payments_app_user SET search_path = payments_core, payments_infra, extensions;
