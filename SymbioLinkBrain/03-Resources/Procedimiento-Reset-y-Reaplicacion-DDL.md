---
title: "Procedimiento de reset y reaplicación de DDL (NeonDB y MongoDB Atlas)"
type: runbook
status: permanent
tags:
  - database/sql
  - database/nosql
  - operations/runbook
  - security/zero-trust
aliases:
  - "Reset DDL"
  - "Reaplicar migraciones"
date: 2026-10-26
updated: 2026-10-26
related:
  - "[[MOC-SymbioLink]]"
  - "[[ADR-003-Rol-DML-de-Aplicacion-y-Nomenclatura-BD]]"
  - "[[Especificacion-DDL-Bases-de-Datos]]"
  - "[[Catalogo-Templates-MongoDB-JsonSchema]]"
  - "[[Sprint-00-infraestructura-zero-trust-gateway]]"
---

# 🔁 Procedimiento de reset y reaplicación de DDL

> [!WARNING]
> Este procedimiento **destruye datos**. Se ejecuta únicamente sobre bases de desarrollo. Nunca sobre una base con datos de usuario reales. Si hay dudas, para y consúltalo con el equipo antes de correr el primer `DROP`.

## Contexto

Al aplicar el Hito 2 sobre Neon y Atlas, las bases ya contenían una **versión previa y distinta** del esquema:

- Tablas con otras columnas y tipos.
- Particiones preexistentes en `analytics`.
- Validador `$jsonSchema` e índices de Mongo con otros nombres.
- `pgcrypto` instalada en `public` en vez de `extensions`.

Como el DDL del Hito 2 es idempotente pero **no migra** un esquema previo divergente (`CREATE TABLE IF NOT EXISTS` no altera columnas existentes), hubo que resetear los esquemas de aplicación y reaplicar el DDL completo. Este documento registra ese procedimiento para que sea reproducible y no viva solo en la descripción de un PR.

> [!NOTE]
> Alcance del reset: esquemas de aplicación y las colecciones `templates` / `template_outbox`. No se tocaron roles, extensiones ni el esquema `extensions`.

## Qué se perdió

- Datos de seed de los 4 temas del sistema (`minimal`, `dark`, `creator`, `professional`), que el script vuelve a insertar con `$setOnInsert`.
- Las tablas de prueba de la versión anterior del esquema.
- **No había datos de usuario reales**: el proyecto no tenía clientes ni cuentas cargadas en ese momento.

## Procedimiento PostgreSQL (5 bases Neon)

> [!CAUTION]
> Los `DROP SCHEMA ... CASCADE` borran tablas y todo objeto dependiente. Verificá el nombre de la base antes de cada bloque.

```sql
-- 1. Verificar que estás en la base correcta
SELECT current_database();

-- 2. Reset de los esquemas de aplicación (repetir por base)
DROP SCHEMA IF EXISTS identity_core CASCADE;
DROP SCHEMA IF EXISTS identity_infra CASCADE;
-- pgcrypto se recrea en extensions desde el DDL, sin CASCADE:
DROP EXTENSION IF EXISTS pgcrypto;
```

Luego se reaplica el DDL con la herramienta del repositorio:

```bash
yarn --cwd infra/scripts db:apply
yarn --cwd infra/scripts db:verify
```

El DDL se ocupa del resto: crea `extensions`, recrea `pgcrypto` dentro de `extensions`, revoca privilegios sobre `public` y reasigna la contraseña de los roles `<servicio>_app_user` desde `SYMBIOLINK_APP_USER_PASSWORD`.

## Procedimiento MongoDB Atlas

```javascript
// 1. Borrar las colecciones del catálogo (desarrollo)
db.template_outbox.drop();
db.templates.drop();

// 2. Reaplicar el script (idempotente: collMod + upserts)
// mongosh <MONGODB_URI> --file infra/database/migrations/06_symbiolink_template_mongo.js
```

> [!TIP]
> El script de Mongo es re-ejecutable: usa `collMod` para actualizar el validador y upserts con `$setOnInsert` para los seeds. Solo el `drop` previo es necesario cuando el esquema anterior era incompatible.

## Verificación posterior

`db:verify` es la fuente de verdad: **51 aserciones** que cubren esquemas, tablas, TTL del outbox, validador de color y aislamiento entre roles.

- [ ] `db:verify` en verde después del reset.
- [ ] El rol `<servicio>_app_user` recibe `42501` (permission denied) al intentar crear en `public`.
- [ ] Un rol de servicio no puede leer el esquema de otro servicio.
- [ ] `REVOKE` sobre `public` y `extensions.gen_random_uuid()` presentes en los 5 DDL.

## Lección aprendida

> [!IMPORTANT]
> Un DDL idempotente **no es lo mismo** que un DDL migrable. Mientras no exista un motor de migraciones (Flyway en los servicios Java, Django migrations en Python), cualquier cambio de columnas exige reset manual y documentado. Queda como deuda explícita para el Hito 3.

## Navegación

[[MOC-SymbioLink]] · [[ADR-003-Rol-DML-de-Aplicacion-y-Nomenclatura-BD]] · [[Especificacion-DDL-Bases-de-Datos]] · [[Persistencia-Multi-Schema-SQL-NoSQL]]
