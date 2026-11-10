---
title: "ADR-003: Rol DML de aplicación por servicio y nomenclatura de bases"
type: adr
status: accepted
tags:
  - database/postgresql
  - security/least-privilege
aliases:
  - "ADR-003"
date: 2026-10-20
updated: 2026-10-20
related:
  - "[[MOC-SymbioLink]]"
  - "[[Sprint-00-infraestructura-zero-trust-gateway]]"
  - "[[Especificacion-DDL-Bases-de-Datos]]"
  - "[[Persistencia-Multi-Schema-SQL-NoSQL]]"
  - "[[05-persistencia-seguridad-db]]"
---

# ADR-003: Rol DML de aplicación por servicio y nomenclatura de bases

> [!IMPORTANT]
> `REVOKE ALL ON SCHEMA public FROM PUBLIC` no restringe al **dueño** de la base. Las 5 URLs de Neon usan `neondb_owner`, que conserva `CREATE` sobre `public`. El criterio "permission denied for schema public" solo se cumple con un rol distinto del dueño.

## Decisión
- **Un rol por servicio:** `identity_app_user`, `profile_app_user`, `plan_app_user`, `media_app_user`, `analytics_app_user`. Cada DDL lo crea `NOLOGIN` e idempotente, concede `USAGE` sobre sus esquemas y `extensions`, y solo `SELECT, INSERT, UPDATE, DELETE` sobre sus tablas (más `ALTER DEFAULT PRIVILEGES`). Ningún rol tiene privilegios en la base de otro servicio ([[05-persistencia-seguridad-db]] §1).
- **`search_path` por rol:** `ALTER ROLE <svc>_app_user SET search_path = <esquemas>, extensions` (sin `public`, cuyo `USAGE` está revocado).
- **Credenciales fuera del SQL:** `infra/scripts/apply-migrations.mjs` asigna `LOGIN PASSWORD` desde `SYMBIOLINK_APP_USER_PASSWORD`. Neon exige ≥ 60 bits de entropía y no admite contraseñas ya hasheadas. En desarrollo la contraseña es compartida; en producción cada servicio usa un secreto distinto.
- **`neondb_owner` actúa como `migrator_admin`** hasta que exista CI/CD ([[05-persistencia-seguridad-db]] §2.3).
- **Nomenclatura:** las bases se llaman `symbiolink_<servicio>_db` (el nombre real en Neon y Atlas) y los archivos de migración usan el mismo prefijo (`0N_symbiolink_<servicio>_db.sql` / `.js`), consistente con la Regla 09. El prefijo corto `symbio_*` de la primera versión se retiró para no mantener dos nomenclaturas para la misma base.
- **Variable de contraseña:** `SYMBIOLINK_APP_USER_PASSWORD` (antes `SYMBIOLINK_APP_USER_PASSWORD`). Al actualizar un `.env` local hay que renombrar la clave; los scripts `db:apply` y `db:rotate-app-password` la leen con el nombre nuevo.
- **UUID:** se mantiene `DEFAULT extensions.gen_random_uuid()` (pgcrypto 1.3 sigue exponiéndola como envoltorio del core). Alternativa futura más simple: `DEFAULT gen_random_uuid()` del core, sin extensión.
- **TTL del outbox Mongo:** índice sobre `publishedAt` (7 días). Un TTL sobre `createdAt` purgaría también eventos aún no publicados. Ver [[Catalogo-Templates-MongoDB-JsonSchema]].

## Verificación
**Neon y Atlas reales (2026-10-20):** `db:apply` + `db:verify` → 51/51 en verde en las 5 bases y en `symbiolink_template_db`. Las bases ya contenían una versión previa distinta del esquema, por lo que se hizo reset antes de reaplicar (procedimiento en [[Procedimiento-Reset-y-Reaplicacion-DDL]]). En `identity`, `pgcrypto` estaba instalada en `public`; mover una extensión de confianza falla (`must be owner of function digest`), así que los DDL hacen `DROP EXTENSION pgcrypto` (sin `CASCADE`, falla en voz alta si algo depende de ella) y la recrean en `extensions`.

**Local:** `yarn --cwd infra/scripts db:verify` (51 aserciones) contra PostgreSQL 16 y MongoDB 8 locales, con un dueño no superusuario que imita a `neondb_owner`: 51/51 en verde y `db:apply` idempotente en dos ejecuciones. Comprobaciones manuales: el dueño **sí** puede `CREATE TABLE public.x`; `identity_app_user` recibe `permission denied for schema public` y `permission denied for schema profile_core`.

> [!NOTE] Actualización 2026-11-10
> Se añade `payments_app_user` para `ms-payments` (propuesto en [[ADR-016-ms-payments-Servicio-Aparte-Checkout-Alojado-y-Webhook]]). Es la excepción a la regla de DML completo: recibe `SELECT, INSERT, UPDATE` pero **no `DELETE`** (un cobro no se borra; solo el outbox se purga). La contraseña sale igualmente de `SYMBIOLINK_APP_USER_PASSWORD`.

## Navegación
[[MOC-SymbioLink]] · [[Especificacion-DDL-Bases-de-Datos]] · [[Procedimiento-Reset-y-Reaplicacion-DDL]] · [[Persistencia-Multi-Schema-SQL-NoSQL]] · [[ADR-001-Perimetro-Docker-Zero-Trust-y-Storage-S3]] · [[ADR-002-Topologia-AMQP-Declarativa-y-Usuarios-Dev]]
