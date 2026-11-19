---
title: "ADR-015: Arquitectura Hexagonal, Ciclo de Publicación y Transactional Outbox en ms-template"
type: adr
status: accepted
tags:
  - architecture/clean-architecture
  - service/ms-template
  - database/mongodb
  - messaging/rabbitmq
aliases:
  - "ADR-015"
  - "Arquitectura ms-template y Contrato template.policy.changed"
date: 2026-11-07
updated: 2026-11-18
related:
  - "[[MOC-SymbioLink]]"
  - "[[04-node-nestjs-gateway-eda]]"
  - "[[Catalogo-Contratos-Endpoints-REST]]"
  - "[[Catalogo-Eventos-AMQP-RabbitMQ]]"
  - "[[Catalogo-Templates-MongoDB-JsonSchema]]"
  - "[[Fase-6-Administracion-Moderacion-y-Templates]]"
---

# ADR-015: Arquitectura Hexagonal, Ciclo de Publicación y Transactional Outbox en `ms-template`

## 1. Contexto

El microservicio `apps/symbiolink-ms-template` gestiona el catálogo maestro de temas visuales y **Design Tokens** de SymbioLink sobre MongoDB (`symbiolink_template_db`) y publica eventos de integración en RabbitMQ (`symbiolink.events.topic`) consumidos por `ms-profile` (`profile.template.events.queue`).

Durante el diseño e implementación se identificaron cuatro decisiones arquitectónicas clave que debían formalizarse para mantener consistencia con [[00-constitucion-arquitecto]], [[04-node-nestjs-gateway-eda]], [[Catalogo-Contratos-Endpoints-REST]] y [[Catalogo-Eventos-AMQP-RabbitMQ]].

---

## 2. Decisiones Adoptadas

### 2.1. Estado Inicial de `CreateTemplate` (`active: false`)
Toda plantilla nueva creada mediante `POST /api/v1/admin/templates` (`CreateTemplateUseCase`) nace como borrador (`active: false`, `version: 1`), ya sea construida desde cero mediante `DesignTokensBuilder` (**Patrón Builder**) o clonada a partir de un tema existente mediante `prototype.cloneWith(...)` (**Patrón Prototype**). La activación en el catálogo público requiere invocar explícitamente `PublishTemplate`.

### 2.2. Separación entre Publicación y Cambio de Política Premium (`PublishTemplate`)
Se mantienen estrictamente los 3 endpoints administrativos definidos en [[Catalogo-Contratos-Endpoints-REST]]:
- `POST /api/v1/admin/templates`
- `PATCH /api/v1/admin/templates/:id/publish`
- `PATCH /api/v1/admin/templates/:id/deactivate`

El endpoint `PATCH /api/v1/admin/templates/:id/publish` acepta opcionalmente `{ "isPremium"?: boolean }`:
- Activa la plantilla (`active = true`).
- Incrementa `version` y actualiza `updatedAt` cuando cambia el estado de activación o el flag `isPremium`.
- Registra el evento `template.policy.changed` en `template_outbox` dentro de la misma transacción multi-documento de MongoDB **cuando cambia la política efectiva**: el template pasa de inactivo a activo o cambia `isPremium`. Un re-publicado de un template ya activo con la misma política no emite nada.
- ~~Si solo se publica un borrador sin cambiar `isPremium`, no se emite `template.policy.changed`.~~ **Enmienda 2026-11-18:** esa regla original dejaba sin fila de política a los templates gratuitos nuevos en la proyección `template_policies` de `ms-profile` (Sprint 05, `T-05.2`), por lo que elegirlos devolvía `422`. Activar un borrador, aunque sea gratuito, ahora emite el evento con `{ isPremium: false, active: true, version }`.
- **Enmienda 2026-11-18 (b):** `template.deactivated` incluye ahora `version` (la del template ya desactivado) para que `ms-profile` ordene ambos eventos con la misma regla de versión; ver [[Catalogo-Eventos-AMQP-RabbitMQ]].

> [!IMPORTANT]
> **Propuesta de contrato formal para `template.policy.changed` (requiere confirmación con el equipo de `ms-profile`):**
> En [[Catalogo-Eventos-AMQP-RabbitMQ]] la routing key `template.policy.changed` está declarada hacia `profile.template.events.queue`, pero su estructura JSON detallada no figuraba en la sección 3 del catálogo. `ms-template` publica el siguiente sobre estándar y payload:
> ```json
> {
>   "eventId": "550e8400-e29b-41d4-a716-446655440000",
>   "eventType": "template.policy.changed",
>   "aggregateId": "creator",
>   "occurredAt": "2026-11-07T18:00:00.000Z",
>   "payload": {
>     "templateId": "creator",
>     "isPremium": true,
>     "active": true,
>     "version": 2
>   }
> }
> ```
> El equipo responsable de `ms-profile` (`TemplateEventsRabbitListener`) debe confirmar los nombres de campos del objeto `payload` antes de activar el consumidor de cambio de política en Fase 6.

### 2.3. Desactivación Segura y Protección del Fallback `minimal`
`PATCH /api/v1/admin/templates/:id/deactivate`:
- Rechaza cualquier intento de desactivar el tema `minimal` lanzando `DefaultTemplateDeactivationException` (`409 Conflict`, código `ERR_DEFAULT_TEMPLATE_DEACTIVATION_409`), garantizando que el fallback de la plataforma siempre permanezca activo.
- Para cualquier otra plantilla activa, persiste `active: false`, incrementa `version` y registra `template.deactivated` con `{ templateId, fallbackThemeId: "minimal" }` (alineado exactamente con [[Catalogo-Eventos-AMQP-RabbitMQ]]) dentro de la misma transacción MongoDB (`MongoUnitOfWorkAdapter`), liberando la sesión determinísticamente en `finally { await session.endSession(); }`.
- **Entrega al menos una vez, Publisher Confirms e Idempotencia:** `RabbitMqEventPublisherAdapter` utiliza un canal con confirmación (`createConfirmChannel()`) y espera `Basic.Ack` del broker antes de que `RelayOutboxEventsUseCase` marque `publishedAt = new Date()`. `OutboxRelayService` previene ciclos `tick()` superpuestos en la misma instancia mediante exclusión mutua en memoria (`isRunning`). En despliegues multi-réplica, la semántica del patrón Outbox es **at-least-once delivery**, garantizando idempotencia extremo a extremo mediante el `eventId` único (`uk_outbox_event_id` en MongoDB y `profile_infra.inbox_events` en `ms-profile`).

### 2.4. Acceso Público de Lectura y Dependencia de Integración con `api-gateway`
En `ms-template`, los endpoints `GET /health`, `GET /api/v1/templates` y `GET /api/v1/templates/:code` son públicos (no exigen `X-Account-Id`), mientras que `/api/v1/admin/templates/**` está protegido por `AdminRoleGuard` (`X-Account-Id` UUID válido + `X-User-Role: ROLE_ADMIN`).

> [!WARNING]
> **Dependencia de integración con `symbiolink-api-gateway`:**
> Para que el renderizado SSR anónimo de perfiles públicos (`/:username`) en `symbiolink-web-client` pueda consultar `GET /api/v1/templates/:code` sin token JWT, el equipo del API Gateway debe agregar en `apps/symbiolink-api-gateway/src/auth/public-routes.ts`:
> - `{ method: 'GET', pattern: /^\/api\/v1\/templates$/ }`
> - `{ method: 'GET', pattern: /^\/api\/v1\/templates\/[^/]+$/ }`

---

## 3. Consecuencias

- **Aislamiento de Dominio:** `src/domain/` y `src/application/` están verificados mediante `test/architecture.spec.ts` con cero imports de `@nestjs/*` (en dominio), `mongoose`, `mongodb` o `amqplib`.
- **Compatibilidad con `$jsonSchema`:** `TemplatePersistenceMapper` traduce `undefined` en dominio a `null` en MongoDB (`description`, `previewImageUrl`, `tokens.backgroundMedia`) y consulta `template_outbox` con `{ publishedAt: null }` para aprovechar el índice parcial `idx_outbox_pending_relay`.
- **Compatibilidad con el Gateway:** `ProblemDetailsFilter` emite siempre `Content-Type: application/problem+json` con estructura RFC 9457, evitando que el `ReverseProxyController` descarte el detalle de error.

---

## 🔗 Conexiones y MOCs
- [[MOC-SymbioLink]]
- [[Catalogo-Templates-MongoDB-JsonSchema]]
- [[Catalogo-Contratos-Endpoints-REST]]
- [[Catalogo-Eventos-AMQP-RabbitMQ]]
- [[Fase-6-Administracion-Moderacion-y-Templates]]

