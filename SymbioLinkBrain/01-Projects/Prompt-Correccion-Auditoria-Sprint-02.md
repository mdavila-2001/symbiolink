---
id: 202604200600
title: Prompt de Corrección de Auditoría Sprint 02 (feat/sprint-02-profile-analytics-e2e)
type: project
status: active
area: "[[MOC-SymbioLink]]"
tags:
  - sprint-2
  - audit
  - subagent-driven-development
  - bugfix
created: 2026-04-20
updated: 2026-04-20
---

# Prompt de Corrección de Auditoría — Sprint 02 (`feat/sprint-02-profile-analytics-e2e`)

> [!IMPORTANT]
> Copia y pega el bloque inferior al agente que está trabajando en la rama `feat/sprint-02-profile-analytics-e2e` para que corrija los 5 **Must-Fix** y los 4 **Should-Fix** detectados en la auditoría de código (`ponytail-review` + `AGENTS.md` §6).

---

```markdown
Actúa como Arquitecto Principal Políglota de SymbioLink en la rama `feat/sprint-02-profile-analytics-e2e`.

Se ha ejecutado una auditoría formal (`ponytail-review` + `AGENTS.md` §6 Quality Gates) sobre el commit `c486bfd`. Debes corregir de forma quirúrgica TODOS los hallazgos **Must-Fix** y **Should-Fix** listados a continuación utilizando `.agents/skills/subagent-driven-development/SKILL.md`, `.agents/skills/test-driven-development/SKILL.md` y `.agents/skills/verification-before-completion/SKILL.md`.

Lee primero:
- `AGENTS.md`
- `.agents/rules/00-constitucion-arquitecto.mdc`
- `.agents/rules/02-java-spring-ddd-hexagonal.mdc`
- `.agents/rules/04-node-nestjs-gateway-eda.mdc`
- `.agents/rules/06-calidad-sonarqube-zero-warnings.mdc`
- `SymbioLinkBrain/03-Resources/Contracts/Catalogo-Eventos-AMQP-RabbitMQ.md`

---

## BLOQUE 1 — MUST FIX (Bloqueantes Críticos de E2E, Anti-IDOR, Outbox/AMQP y Excepciones)

### 1. Corregir `infra/scripts/verify-sprint-02-e2e.mjs` (Auth Token `undefined` + Redirect Manual)
- **Problema actual:**
  1. `setupSessionStep` guarda el token en `ctx.tokens.accessToken` (y existe el helper `authed(ctx)` en la línea 63), pero en `createLinksStep` (L224), `linkQuotaExceededStep` (L241) y `analyticsDashboardStep` (L280) pasaste `{ token: ctx.token }` (`undefined`), provocando `401 Unauthorized` al correr contra el Gateway real.
  2. En `publicProfileAndRedirectStep` (L254), `call(ctx.api, '/go/' + firstLinkId)` usa `fetch` sin `redirect: 'manual'`, por lo que `fetch` intenta seguir el redirect a `https://example.com/link-1` en lugar de capturar el `302 Found` y el header `Location`.
- **Corrección requerida:**
  - Reemplazar `{ token: ctx.token }` por `authed(ctx)` en `createLinksStep`, `linkQuotaExceededStep` y `analyticsDashboardStep`.
  - Extender `call(base, path, opts)` en `infra/scripts/verify-sprint-02-e2e.mjs` para aceptar `redirect: opts.redirect ?? 'follow'` y pasar `{ redirect: 'manual' }` cuando se invoca `/go/${firstLinkId}`.
  - Agregar test unitario en `infra/scripts/sprint-02-e2e-flow.test.mjs` que verifique este comportamiento.

### 2. Cerrar vulnerabilidad Anti-IDOR Cross-Profile en enlaces de `ms-profile`
- **Problema actual:**
  - En `DeleteLinkUseCase.java`, `UpdateLinkUseCase.java`, `ToggleLinkActivationUseCase.java` y `ReorderLinksUseCase.java`, se verifica que `profileId` pertenezca a `accountId`, pero luego el enlace se carga o elimina solo por `linkId` (`linkRepository.findById(linkId)` o `linkRepository.delete(new LinkId(linkIdRaw))`) **sin verificar que `link.profileId().equals(profileId)`**. Un usuario dueño de `profileB` puede modificar o borrar un `linkId` perteneciente a `profileA` de otro usuario.
- **Corrección requerida:**
  - En `DeleteLinkUseCase`, `UpdateLinkUseCase` y `ToggleLinkActivationUseCase`: cargar el link y verificar `if (!link.profileId().equals(profile.id())) throw new ProfileAccessDeniedException();` (o exponer `findByIdAndProfileId(LinkId, ProfileId)` en `LinkRepository` / `JpaLinkRepositoryAdapter`) antes de actualizar o eliminar.
  - En `ReorderLinksUseCase`: verificar que todos los `linkId` recibidos pertenezcan a `profile.id()` y que el conjunto coincida con los enlaces del perfil; si algún `linkId` pertenece a otro perfil o no existe en `profile.id()`, lanzar `ProfileAccessDeniedException` / `LinkNotFoundException`.

### 3. Implementar Outbox Relay en `ms-profile` y corregir `AmqpConsumerService` en `ms-analytics`
- **Problema actual:**
  1. `JpaProfileOutboxServiceAdapter.java` inserta `profile.created` y `analytics.link.clicked` en `profile_infra.outbox_messages`, pero **no existe ningún Outbox Relay** que publique esos mensajes en el exchange RabbitMQ `symbiolink.events.topic` y marque `status = 'PUBLISHED'` + `published_at`.
  2. En `apps/symbiolink-ms-analytics/src/amqp-consumer.service.ts` (L27-L28), se llama a `ch.assertQueue(queue, { durable: true })` sin `"x-dead-letter-exchange": "symbiolink.events.dlx"`. Como `infra/rabbitmq/definitions.json` ya pre-declara `analytics.profile-mapping.queue` y `analytics.clicks.queue` con `x-dead-letter-exchange: symbiolink.events.dlx`, RabbitMQ aborta el canal con `406 PRECONDITION_FAILED`.
  3. `AmqpConsumerService` no registra `event_id` en `analytics_infra.inbox_events` (idempotencia obligatoria) ni soporta tanto sobre AMQP (`{ eventId, eventType, payload }`) como payload directo.
- **Corrección requerida:**
  - En `ms-profile`: implementar un `OutboxRelayScheduler` (`@Scheduled(fixedDelayString = "${symbiolink.outbox.poll-interval-ms:1000}")` + `@EnableScheduling`) que lea lotes `PENDING` de `SpringDataOutboxJpaRepository`, publique en `symbiolink.events.topic` usando `RabbitTemplate` con routing key `eventType` y sobre JSON `{ eventId, eventType, aggregateId, occurredAt, payload }`, y actualice `status = "PUBLISHED"` y `publishedAt = Instant.now()`.
  - En `apps/symbiolink-ms-analytics/src/amqp-consumer.service.ts`:
    - Declarar `assertQueue` con `arguments: { 'x-dead-letter-exchange': 'symbiolink.events.dlx' }` (idéntico a `infra/rabbitmq/definitions.json`).
    - Eliminar los 3 bloques `catch {}` vacíos (prohibidos por Regla 00 y Regla 06): registrar el error con `Logger` de NestJS y hacer `ch.nack(msg, false, false)` ante mensajes inválidos para enrutarlos a DLQ.
    - Verificar e insertar `event_id` en `analytics_infra.inbox_events` (`INSERT INTO analytics_infra.inbox_events (event_id, event_type) VALUES ($1, $2) ON CONFLICT (event_id) DO NOTHING`) de forma transaccional antes de procesar `profile.created` o `analytics.link.clicked`.

### 4. Corregir contrato AMQP de `EntitlementsChangedEvent` + `PESSIMISTIC_WRITE` e Inbox en `SyncEntitlementsUseCase`
- **Problema actual:**
  - Según `Catalogo-Eventos-AMQP-RabbitMQ.md`, `plan.entitlements.changed` tiene estructura de sobre `{ eventId, eventType, aggregateId, occurredAt, payload: { accountId, tier, maxProfiles, maxActiveLinks } }` (igual que `UserRegisteredEvent.java`), pero `EntitlementsChangedEvent.java` fue escrito plano sin `eventId` ni `payload`.
  - Además, `SyncEntitlementsUseCase.java` no verifica idempotencia en `ProcessedEventRepository` (`profile_infra.inbox_events`) ni adquiere lock pesimista con `entitlementsRepository.findForUpdate(accountId)`.
- **Corrección requerida:**
  - Actualizar `EntitlementsChangedEvent.java` para soportar el sobre estándar (`eventId`, `eventType`, `aggregateId`, `occurredAt`, `payload`) manteniendo compatibilidad si vienen campos planos.
  - En `SyncEntitlementsUseCase`: verificar `processedEventRepository.existsByEventId(eventId)`, bloquear con `entitlementsRepository.findForUpdate(accountId)`, actualizar `tier`, `maxProfiles`, `maxActiveLinks` y guardar el evento en `processedEventRepository.markProcessed(eventId, "plan.entitlements.changed")`.

### 5. Mapear `InvalidLinkException`, `InvalidBlockException` y UUID inválido en `/go/{linkId}`
- **Problema actual:**
  - `InvalidLinkException` e `InvalidBlockException` no están registradas en `GlobalExceptionHandler.java`, cayendo en `500 Internal Server Error` en vez de `422 Unprocessable Entity` (`ERR_VALIDATION_422`).
  - En `GoLinkController.java`, `UUID.fromString(rawLinkId)` lanza `IllegalArgumentException` si `rawLinkId` no es un UUID válido, devolviendo `500` en lugar de `404 Not Found`.
- **Corrección requerida:**
  - Registrar `InvalidLinkException.class` e `InvalidBlockException.class` en `@ExceptionHandler` de `GlobalExceptionHandler.java` devolviendo `422` (`ERR_VALIDATION_422`, RFC 9457 `application/problem+json`).
  - En `GoLinkController.java`, capturar `IllegalArgumentException` al parsear el UUID y lanzar `new LinkNotFoundException(rawLinkId)` para responder `404 Not Found` (`ERR_RESOURCE_NOT_FOUND_404`).

---

## BLOQUE 2 — SHOULD FIX (Regla 00, Regla 04, Regla 06 y Tests Unitarios)

1. **Eliminar credenciales hardcodeadas:**
   - En `infra/docker/docker-compose.yml` (servicio `ms-analytics`), reemplazar `RABBITMQ_URL` hardcodeado por variables de entorno (`${RABBITMQ_DEFAULT_USER}`, `${RABBITMQ_DEFAULT_PASS}`, `${RABBITMQ_DEFAULT_VHOST}`) igual que el resto de servicios.
   - En `apps/symbiolink-ms-analytics/src/database.provider.ts`, eliminar el fallback hardcodeado `'change-me-Min12-Mixed-Chars-9!'` y exigir `process.env.DB_PASSWORD` o `process.env.DATABASE_URL`.
2. **Cumplir Regla 00 (funciones <= 20 líneas, máx 3 parámetros, complejidad cognitiva <= 8):**
   - Refactorizar `AnalyticsService.recordVisit` y `AnalyticsService.getDashboard` en `apps/symbiolink-ms-analytics/src/analytics.service.ts` extrayendo métodos privados cortos (`<= 20` líneas cada uno).
   - Reducir parámetros de constructores/métodos que exceden 3 parámetros:
     - Agrupar o inyectar fachada/objetos de comando donde corresponda en `UpdateProfileCustomizationUseCase.updateDetails`, `Profile.restoreCustomization` y `ProfileOutboxService.recordEvent`.
3. **Agregar tests unitarios faltantes en `ms-profile` y `ms-analytics`:**
   - En `apps/symbiolink-ms-profile/src/test/java/.../application/usecase/`:
     - `CreateLinkUseCaseTest` (creación exitosa + rechazo por cuota `LinkQuotaExceededException` + rechazo anti-IDOR).
     - `UpdateLinkUseCaseTest` & `DeleteLinkUseCaseTest` (incluyendo test que demuestre que intentar borrar/editar un `linkId` de otro `profileId` lanza `ProfileAccessDeniedException`).
     - `ToggleLinkActivationUseCaseTest` (activar superando cuota `maxActiveLinks` lanza `403 LinkQuotaExceededException`).
     - `SyncEntitlementsUseCaseTest` (idempotencia por `eventId` + actualización de `tier`, `maxProfiles`, `maxActiveLinks`).
     - `ResolveGoLinkUseCaseTest` (registra evento `analytics.link.clicked` en outbox y retorna URL destino).
   - En `apps/symbiolink-ms-analytics`:
     - Tests unitarios para `AmqpConsumerService` verificando idempotencia por `event_id` y manejo de sobre AMQP.

---

## VERIFICACIÓN OBLIGATORIA ANTES DE COMMIT / PUSH

Ejecuta y demuestra con salida real en consola:
1. `node infra/scripts/check-infra-guardrails.mjs`
2. `node --test infra/scripts/sprint-02-e2e-flow.test.mjs`
3. `npm --prefix apps/symbiolink-api-gateway test && npm --prefix apps/symbiolink-api-gateway run lint`
4. `npm --prefix apps/symbiolink-ms-analytics test && npm --prefix apps/symbiolink-ms-analytics run lint && npm --prefix apps/symbiolink-ms-analytics run build`
5. `.\apps\symbiolink-ms-profile\mvnw.cmd -f apps\symbiolink-ms-profile\pom.xml test -Dtest="*UseCaseTest,*Test,!JpaRepositoryAdaptersTest,!GatewayIdentityFilterTest,!CreateProfileConcurrencyTest,!ProfileControllerTest,!UserRegisteredListenerTest"` (y si Docker está activo, la suite completa `./apps/symbiolink-ms-profile/mvnw -f apps/symbiolink-ms-profile/pom.xml clean test`).

Haz commits atómicos siguiendo Conventional Commits (`fix(profile): ...`, `fix(analytics): ...`, `fix(e2e): ...`, `test(profile): ...`) y haz `git push origin feat/sprint-02-profile-analytics-e2e`.
```
