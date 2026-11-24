---
title: "ADR-018: Plan ULTRA, diseños propios por cuenta, catálogo de fuentes en BD, clics unificados y bloqueo de tarjetas simuladas"
type: adr
status: accepted
tags:
  - architecture/plans
  - architecture/payments
  - architecture/profile
  - service/ms-plan
  - service/ms-profile
  - service/ms-payment
  - service/ms-analytics
  - service/ms-template
  - security/zero-trust
aliases:
  - "ADR-018"
date: 2026-11-21
updated: 2026-11-21
related:
  - "[[MOC-SymbioLink]]"
  - "[[ADR-016-ms-payments-Servicio-Aparte-Checkout-Alojado-y-Webhook]]"
  - "[[ADR-017-Revocacion-de-Sesiones-por-Cuenta-en-Redis]]"
  - "[[ADR-007-ms-plan-Dominio-Inmutable-Strategy-e-Inbox-Idempotente]]"
  - "[[ADR-008-ms-plan-Cambio-de-Plan-con-Outbox-Transaccional-y-Relay]]"
  - "[[Catalogo-Contratos-Endpoints-REST]]"
  - "[[Catalogo-Eventos-AMQP-RabbitMQ]]"
  - "[[Especificacion-DDL-Bases-de-Datos]]"
---

# ADR-018: Plan ULTRA, diseños propios, catálogo de fuentes, clics unificados y bloqueo de tarjetas

> [!IMPORTANT]
> Estado: **`accepted`** (PR #79 de SymbioLink v2, revisado y corregido el 2026-11-21). Registra decisiones que el PR introdujo sin ADR: el renombre `ENTERPRISE` → `ULTRA` es un cambio de contrato entre cinco servicios.

## Contexto
El PR #79 amplió el producto en cinco frentes a la vez. Cada uno cambia un contrato o una regla de negocio y por eso se deja constancia aquí, con las correcciones de la revisión.

## Decisiones

### 1. El plan superior se llama `ULTRA`
- `ENTERPRISE` pasa a `ULTRA` en `ms-plan`, `ms-payment`, `ms-profile`, `ms-analytics`, el web-client y las migraciones SQL. El id determinista de la fila (`3333…`) **no cambia**, así que ninguna clave foránea se rompe.
- Las migraciones `02`, `03`, `05` y `07` se pueden re-ejecutar: actualizan las filas históricas con `ENTERPRISE`.
- **Alias temporal:** `ms-plan` sigue aceptando `planCode: ENTERPRISE` en `payment.*` (`LEGACY_TIER_ALIASES`) para los mensajes que ya estaban en cola durante el despliegue. Se retira cuando las colas se hayan drenado con la versión nueva (revisar tras un ciclo de despliegue completo).
- El precio no cambia: `ULTRA` = $29.99 al mes. Solo se vende `MONTHLY` ([[ADR-016-ms-payments-Servicio-Aparte-Checkout-Alojado-y-Webhook]]).

### 2. Diseños propios con cuota por plan (`MAX_CUSTOM_TEMPLATES`)
- Cuota por plan: `BASICO` 0, `PRO` 1, `ULTRA` 5 (el admin puede cambiarla; `-1` es ilimitado). `ms-plan` la publica como `maxCustomTemplates` en `plan.entitlements.changed` y `ms-profile` la proyecta.
- Un evento **sin** `maxCustomTemplates` (publicado antes del despliegue) usa el valor por defecto del tier y no `0`; con `0` se desactivarían los diseños de la cuenta.
- Bajar de plan desactiva los diseños que superan la cuota y desasigna los perfiles que los usaban.
- **Regla de plantillas base:** un diseño propio solo puede partir de una plantilla del catálogo que exista, esté activa y que la cuenta pueda usar. `BASICO` solo usa los dos temas gratuitos por defecto (`minimal`, `dark`), aunque el admin marque otra plantilla como no premium.
- **Tokens:** `ms-profile` valida el JSON de tokens antes de servirlo en el perfil público: nombres de token `^-{0,2}[A-Za-z][A-Za-z0-9-]{0,63}$`, recorre listas, bloquea `url(`, `\`, `;{}<>` y `@import`, exige `https` o una ruta de `ms-media`, y limita el JSON a 16 384 caracteres.
- El perfil público (SSR) mezcla los tokens propios sobre el tema base, así que un diseño parcial nunca rompe la página.

### 3. Catálogo de fuentes de enlace en BD
- Tabla `profile_core.link_sources`, con búsqueda y selector en el web-client y gestión admin (`/api/v1/admin/link-sources`, solo `ROLE_ADMIN`). Lectura pública de las fuentes activas en `GET /api/v1/link-sources`.
- `iconKey` y el código de fuente siguen `^[a-z0-9][a-z0-9_-]{0,63}$`; un valor mal formado responde 422.

### 4. Clics unificados en `/go/:id` con `targetType`
- `/go/:id` resuelve enlaces normales (`LINK`) y redes sociales (`SOCIAL`). El evento `analytics.link.clicked` lleva `targetType`; los eventos antiguos sin él cuentan como `LINK`.
- **El id de una red social pertenece a un solo perfil.** El servidor no acepta el id que manda el cliente: lo conserva solo si ese perfil ya lo guardó y ningún otro perfil lo tiene; en otro caso genera uno nuevo. Así nadie puede apropiarse de los clics ni de la redirección de otro perfil.
- La búsqueda del id es una consulta indexada (`idx_blocks_socials_gin`, índice GIN parcial sobre `content_blocks.configuration`) y no recorre todos los bloques sociales.
- Los bloques sociales heredados que no guardaron su id dejan de resolver en `/go` hasta que el dueño guarde sus redes una vez.

### 5. Bloqueo de tarjetas simuladas
- La pasarela simulada acepta una tarjeta ficticia. `ms-payment` guarda la **huella HMAC-SHA256** del número (nunca el número ni el CVV), los últimos 4 dígitos y la marca.
- Solo las **tarjetas de rechazo de prueba** (`4000 0000 0000 0002`, `5100 0000 0000 0002` o terminadas en `0002`) se bloquean, y solo cuando el pago pasa de `PENDING` a `FAILED`. Elegir "fallo" con otra tarjeta falla el pago pero no bloquea a nadie. Una tarjeta bloqueada rechaza todos los intentos, de cualquier cuenta, hasta que un admin la desbloquee con un motivo auditado (`/api/v1/admin/payments/**`, solo `ROLE_ADMIN`).
- La clave HMAC (`PAYMENT_CARD_FINGERPRINT_SECRET`) es obligatoria, de al menos 32 bytes y **sin valor por defecto**: sin ella el servicio no arranca.

## Pendientes conocidos
> [!WARNING]
> - **El bloqueo se salta si no se manda tarjeta.** El formulario de checkout permite dejarla vacía y el resultado `SUCCEEDED` se acepta igual. Es un control de demostración, no de seguridad: si debe serlo, hay que exigir tarjeta y adaptar los runners E2E.
> - `plan.entitlements.changed` se aplica sin mirar `occurredAt`: un evento viejo reprocesado desde la DLQ puede desactivar diseños. Falta ordenar por versión, como ya se hace con `template.policy.changed`.
> - `payment_error_logs` se documenta como inmutable pero el rol de la aplicación puede hacer `UPDATE`.
> - Hay una carrera al crear la primera fila de bloqueo de una tarjeta nueva (dos fallos simultáneos); con la carga actual es poco probable.
> - Sin tests contra Postgres para `blocked_cards` ni `payment_error_logs`, ni de seguridad real sobre `/api/v1/admin/payments/**`.
> - Falta el runner E2E del Sprint 06 y la verificación integral con el stack Docker.

---
[[MOC-SymbioLink]] · [[ADR-016-ms-payments-Servicio-Aparte-Checkout-Alojado-y-Webhook]] · [[Catalogo-Eventos-AMQP-RabbitMQ]] · [[Catalogo-Contratos-Endpoints-REST]]
