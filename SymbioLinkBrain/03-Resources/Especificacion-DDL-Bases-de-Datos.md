---
title: "Especificación Técnica de DDL y Bases de Datos: SymbioLink"
type: spec
status: permanent
tags:
  - database/sql
  - database/nosql
  - architecture/persistence
  - security/zero-trust
aliases:
  - "DDL Specification"
  - "Esquemas de Base de Datos"
date: 2026-10-16
updated: 2026-11-19
related:
  - "[[MOC-SymbioLink]]"
  - "[[05-persistencia-seguridad-db]]"
  - "[[Persistencia-Multi-Schema-SQL-NoSQL]]"
---

# 🗄️ Especificación Técnica de DDL y Bases de Datos (SymbioLink)

Este documento centraliza la topología de persistencia, reglas de aislamiento multi-schema y scripts DDL iniciales para los 8 servicios de **SymbioLink**.

> [!IMPORTANT]
> **Directiva de Persistencia Inmutable:**
> 1. Patrón estricto **Database-per-Service**: ningún microservicio puede acceder a las tablas de otro microservicio de forma directa.
> 2. **Prohibición del esquema `public`**: Todo motor relacional en NeonDB PostgreSQL debe segmentarse en `*_core` (entidades de negocio), `*_infra` (outbox, inbox, proyecciones técnicas) y `extensions` (`gen_random_uuid()`).
> 3. Los scripts físicos ejecutables residen en `infra/database/migrations/`.

---

## 📊 Matriz Consolidada de Persistencia

| Microservicio | Motor de Persistencia | Nombre de BD | Esquemas / Colecciones | Propósito Principal |
| :--- | :--- | :--- | :--- | :--- |
| **`ms-identity`** | NeonDB PostgreSQL 16+ | `symbiolink_identity_db` | `identity_core`, `identity_infra`, `extensions` | Cuentas, credenciales Argon2id, sesiones de refresco rotativas. |
| **`ms-profile`** | NeonDB PostgreSQL 16+ | `symbiolink_profile_db` | `profile_core`, `profile_infra`, `extensions` | Perfiles 1:N, árbol Composite de bloques/links, proyecciones locales. |
| **`ms-plan`** | NeonDB PostgreSQL 16+ | `symbiolink_plan_db` | `plan_core`, `plan_infra`, `extensions` | Catálogo de planes, cuotas (`MAX_PROFILES`), suscripciones activas. |
| **`ms-media`** | NeonDB PostgreSQL 16+ | `symbiolink_media_db` | `media_core`, `media_infra`, `extensions` | Metadatos de archivos, hash SHA-256 deduplicado, punteros a MinIO S3. |
| **`ms-payments`** | NeonDB PostgreSQL 16+ | `symbiolink_payments_db` | `payments_core`, `payments_infra`, `extensions` | Pagos de suscripción (dinero en centavos), eventos de webhook idempotentes, outbox. **Propuesto** (ver [[Guia-Crear-ms-payments-Spring-Boot]]). |
| **`ms-template`**| MongoDB Atlas (NoSQL) | `symbiolink_template_db` | `templates`, `template_outbox` | Design Tokens, variables CSS, validación `$jsonSchema`, purga TTL 7 días. |
| **`ms-analytics`**| NeonDB PostgreSQL 16+ | `symbiolink_analytics_db` | `analytics_raw`, `analytics_cqrs`, `analytics_infra`, `extensions` | Mapeo de cuentas, visitas/clics crudos, tablas de Rollup diario O(1). |
| **`api-gateway`** | Redis 7.4 In-Memory | N/A (Cache/Keys) | `jwt:blacklist:*`, `ratelimit:*`, `cache:profile:*` | Lista negra JTI en logout/suspensión, limitador de tasa perimetral. |

---

## 🛠️ Resumen de Migraciones SQL y NoSQL

### 1. `01_symbiolink_identity_db.sql`
- **Tablas:**
  - `identity_core.accounts`: UUID primario nativo, email único, hash Argon2id, estado (`ACTIVE`, `SUSPENDED`, `PENDING_VERIFICATION`).
  - `identity_core.refresh_sessions`: Rotación de refresh tokens, huella de navegador, expiración y revocación.
  - `identity_infra.outbox_messages`: Registro de eventos para Transactional Outbox Relay.
  - `identity_infra.inbox_events`: Idempotencia de consumo de eventos.

### 2. `02_symbiolink_profile_db.sql`
- **Soporte Multi-Perfil (1:N):**
  - Se eliminó la restricción `UNIQUE (account_id)` para permitir múltiples perfiles por usuario.
  - `profile_core.profiles`: Estado (`PENDING`, `ACTIVE`, `SUSPENDED`), versionado optimista `@Version BIGINT`, bandera `hide_branding`.
  - Índice parcial `idx_profiles_theme_active` para soportar degradación en <2 ms ante eventos `TemplateDeactivated`.
  - `profile_core.links`: Enlaces con ventana de activación (`schedule_start`, `schedule_end`) y ordenamiento.
  - `profile_core.content_blocks`: Implementación del patrón Composite GoF para contenedores y widgets (`LINK`, `HEADER`, `SOCIALS_GROUP`, `MEDIA_EMBED`, `CONTAINER`, `CONTACT`).
  - `profile_core.entitlements_projections`: Proyección local para bloqueo pesimista `SELECT ... FOR UPDATE` al validar cuotas de creación de perfil.
  - `profile_core.template_policies`: Proyección local de políticas de templates (`theme_id PK`, `is_premium`, `active`, `version`, `updated_at`), sembrada idempotente con los 4 temas fundacionales (`minimal`, `dark`, `creator`, `professional`, `ON CONFLICT DO NOTHING`) y mantenida por eventos `template.policy.changed` / `template.deactivated` respetando el orden causal por `version` (Sprint 05, `T-05.2`). `"minimal"` funciona además como respaldo permanente en dominio si la tabla aún estuviera vacía.

### 3. `03_symbiolink_plan_db.sql`
- **Tablas & Seed Inicial:**
  - `plan_core.plan_definitions`: `BASICO` (\$0.00), `PRO` (\$9.99) y `ENTERPRISE` (\$29.99).
  - `plan_core.plan_features`: Control de `MAX_PROFILES` (`1` en Básico, `10` en PRO, `20` en Enterprise), `MAX_ACTIVE_LINKS` (`5` en Básico, ilimitado `NULL` en PRO y Enterprise) y features avanzadas (`PREMIUM_TEMPLATES`, `REMOVE_BRANDING`, `SCHEDULED_LINKS`, `ADVANCED_ANALYTICS` habilitadas en PRO y Enterprise).
  - `plan_core.subscriptions`: Relación 1:1 entre cuenta y suscripción activa. Incluye `current_period_start`, `current_period_end` (`NULL` para el plan `BASICO` abierto, o `+30 días` para planes pagados), `cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE`, `past_due_since TIMESTAMPTZ NULL`, `last_payment_id UUID NULL`, `last_payment_occurred_at TIMESTAMPTZ NULL` y `last_event_occurred_at TIMESTAMPTZ NULL` (añadidas con `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` idempotente en Sprint 04 para orden causal estricto entre pagos exitosos, fallidos y reembolsados).
  - `plan_core.plan_definitions.limits_revision` / `plan_core.subscriptions.limits_revision_broadcast` (`BIGINT NOT NULL DEFAULT 0`, `ALTER ... ADD COLUMN IF NOT EXISTS`) e índice `idx_subscriptions_limits_pending`: el cambio de límites de un nivel sube la revisión del plan y cada suscripción recuerda la última revisión ya difundida; así la difusión de `plan.entitlements.changed` es reanudable y nunca publica derechos viejos.
  - `plan_infra.plan_limit_changes`: auditoría durable (administrador, nivel, revisión, valores anteriores y nuevos) escrita en la misma transacción que el cambio, sin datos personales.
  - `plan_infra.inbox_events`: Idempotencia de eventos consumidos por `event_id`, con `payment_id UUID NULL` e índice parcial `idx_plan_inbox_payment_id` para correlación segura y protección frente a eventos fuera de orden.

### 4. `04_symbiolink_media_db.sql`
- **Deduplicación & Integridad:**
  - `media_core.media_assets`: cada activo pertenece a una cuenta **y a un perfil** (`profile_id`). `UNIQUE (account_id, profile_id, file_hash_sha256)` evita repetir la misma imagen dentro de un perfil, y permite que la misma imagen exista en varios perfiles de la cuenta o en otras cuentas (decisión de Marcelo, 2026-11-09).
  - `public_url` guarda la ruta estable `/<account_id>/<profile_id>/<hash>.webp`; el bucket sigue privado y la URL prefirmada de 15 min se genera al leer, no se guarda.
  - Restricción estricta de tipos MIME (`image/jpeg`, `image/png`, `image/webp`, `image/gif`). Todo objeto almacenado es WebP; GIF se admite como entrada y conserva la animación.
  - Migración idempotente sobre la tabla anterior: añade `profile_id` con `SET NOT NULL` (si hubiera filas antiguas sin perfil, falla en voz alta) y reemplaza `uk_media_hash` por `uk_media_profile_hash`.

### 5. `05_symbiolink_analytics_db.sql`
- **Arquitectura CQRS & Ingesta Asíncrona:**
  - `analytics_cqrs.account_profile_mappings`: Resuelve la relación 1:N para validar acceso a analíticas.
  - `analytics_cqrs.account_entitlements`: Proyección de `advanced_analytics` y `plan_code` sincronizada por `plan.entitlements.changed` (`T-05.S2`).
  - `analytics_raw.profile_visits` y `analytics_raw.link_clicks`: Tablas de append-only para ingesta no bloqueante `202 Accepted`.
  - `analytics_cqrs.daily_profile_rollups` y `analytics_cqrs.daily_link_rollups`: Rollup precalculado diario en **UTC** (`(CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date`) para lecturas rápidas por fecha (`T-05.1`) sin tocar las tablas crudas.

### 6. `06_symbiolink_template_mongo.js`
- **Colección `templates`:** Validación estricta `$jsonSchema` BSON para garantizar que ningún token de color corrupto rompa el renderizado de Angular SSR.
- **Colección `template_outbox`:** Índice TTL `expireAfterSeconds: 604800` (7 días) para purga automática de disco y filtro parcial para consultas O(1) del worker relay.

---

### 7. `07_symbiolink_payments_db.sql`
Propuesto el 2026-11-10 para `ms-payments` ([[Guia-Crear-ms-payments-Spring-Boot]]); aún no hay servicio que lo use. Probado en Postgres 16 local: aplicado dos veces (idempotente), reglas ejercitadas con el rol `payments_app_user` y `db:verify` 8/8.
- **`payments_core.payments`:** un intento de pago de una cuenta hacia `PRO` o `ENTERPRISE`. **Dinero en centavos** (`amount_minor BIGINT > 0`, `999` = USD 9.99), `refunded_amount_minor BIGINT NULL` (importe efectivamente devuelto en centavos en `REFUNDED`, añadido de forma idempotente en Sprint 04) y `currency` de tres letras mayúsculas. `status` en `PENDING`, `SUCCEEDED`, `FAILED`, `CANCELED`, `EXPIRED`, `REFUNDED`, con `paid_at` presente exactamente cuando el dinero llegó (`SUCCEEDED` o `REFUNDED`). `version` para el `@Version` de JPA.
- **Idempotencia y doble cobro:** `UNIQUE (account_id, idempotency_key)` (reintentar "pagar" no crea otro cobro), `UNIQUE (provider, provider_session_id)` y un índice único parcial que impide **dos pagos `PENDING` de la misma cuenta y plan**. Un pago abandonado debe pasar a `EXPIRED` o `CANCELED` para liberar el siguiente intento.
- **Sin datos de tarjeta:** el cobro ocurre en el checkout alojado de la pasarela; aquí solo quedan sus identificadores. El estado de la suscripción (`ACTIVE`, `PAST_DUE`...) sigue siendo de `ms-plan`.
- **`payments_infra.webhook_events`:** `UNIQUE (provider, provider_event_id)` para que un webhook reenviado no se procese dos veces (`INSERT ... ON CONFLICT DO NOTHING`), con el cuerpo en `JSONB`.
- **`payments_infra.outbox_messages`:** Outbox transaccional con el mismo formato que el resto de servicios.
- **Privilegios más estrictos:** `payments_app_user` recibe `SELECT`, `INSERT` y `UPDATE`, **sin `DELETE`** (un cobro no se borra, se corrige con un estado), salvo en `outbox_messages`, que sí se purga.
- **Operación:** `db:apply` y `db:verify` ahora exigen `PAYMENTS_DATABASE_URL` (ver `.env.example`): hay que crear antes la base `symbiolink_payments_db` en Neon.

---

## 🔐 Roles y privilegios (Hito 2)

- Cada DDL crea `<svc>_app_user` (`NOLOGIN`, idempotente) con `USAGE` sobre sus esquemas y `extensions` y solo DML sobre sus tablas; `search_path` fijado por rol. El dueño (`neondb_owner`) actúa como `migrator_admin`. Detalle y razones: [[ADR-003-Rol-DML-de-Aplicacion-y-Nomenclatura-BD]].
- `apply-migrations.mjs` asigna la contraseña desde `SYMBIOLINK_APP_USER_PASSWORD`; el SQL nunca contiene secretos.
- **Claves primarias sin `id` generado, por diseño** (la clave viene de otro servicio o es compuesta): `inbox_events.event_id`, `entitlements_projections.account_id`, `account_profile_mappings.profile_id` y las claves compuestas de los rollups. Solo las columnas `id` llevan `DEFAULT extensions.gen_random_uuid()`.
- Los índices `idx_accounts_email`, `idx_subscriptions_account` e `idx_media_hash` se eliminan: duplicaban el índice de sus restricciones `UNIQUE`.

> [!WARNING]
> **Decisiones de modelo pendientes (no bloquean el Hito 2):**
> - `max_active_links` exige `>= 1`, pero el evento `EntitlementsChanged` usa `-1` para ilimitado y `plan_features.limit_value` usa `NULL`: definir un único mapeo.
> - `daily_profile_rollups.unique_visitors` no tiene columna fuente en `analytics_raw.profile_visits` (falta un identificador o hash de visitante).
> - `ROLE_MODERATOR` (CHECK de `accounts.role`) no tiene especificación ni seed (`ENTERPRISE` quedó especificado y sembrado en `symbiolink_plan_db` el 2026-11-06 con 20 perfiles, links ilimitados y precio \$29.99 USD).
> - ~~`media_assets.public_url NOT NULL` choca con el bucket `private`~~ y ~~`UNIQUE (file_hash_sha256)` global~~: resueltos el 2026-11-09 (ver sección 4 y [[Spec-ms-media-Fase-2-Procesamiento-Multimedia]]).

---

## 🔗 Referencias Cruzadas
- [[MOC-SymbioLink]]
- [[Persistencia-Multi-Schema-SQL-NoSQL]]
- [[Catalogo-Templates-MongoDB-JsonSchema]]
- [[Fase-4-Planes-y-Cuotas-Multi-Perfil]]
