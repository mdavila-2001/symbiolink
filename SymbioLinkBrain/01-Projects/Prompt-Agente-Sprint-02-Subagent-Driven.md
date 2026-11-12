---
title: "Prompt Maestro para Agente IA: Ejecución Sprint 02 (Subagent-Driven)"
type: project
status: active
tags:
  - project/sprint-02
  - sdd/prompt
  - agent/orchestration
aliases:
  - "Prompt Agente Sprint 02"
  - "Runbook Subagent-Driven Sprint 02"
date: 2026-11-11
updated: 2026-11-11
related:
  - "[[MOC-SymbioLink]]"
  - "[[Plan-Sprint-02-Ejecucion-Por-Fases]]"
  - "[[Sprint-02-fachada-publica-perfil-y-analitica]]"
  - "[[Product-Backlog]]"
  - "[[Catalogo-Contratos-Endpoints-REST]]"
  - "[[Catalogo-Eventos-AMQP-RabbitMQ]]"
---

# Prompt Maestro para Agente IA — Ejecución del Sprint 02 con `subagent-driven-development`

> [!TIP] Cómo usar este documento
> Copia el bloque de abajo (o pasa este archivo `@[SymbioLinkBrain/01-Projects/Prompt-Agente-Sprint-02-Subagent-Driven.md]`) al agente de IA para que ejecute de principio a fin lo que resta del **Sprint 02** utilizando la **Opción 1 (`subagent-driven-development`)** sobre el plan [[Plan-Sprint-02-Ejecucion-Por-Fases]].

---

## 📋 Bloque de Prompt para copiar y pegar al Agente

```markdown
Actúa como Orquestador Principal de SymbioLink y ejecuta el trabajo restante del **Sprint 02** hasta alcanzar **26/26 puntos Done** usando **Opción 1: Subagent-Driven Development** (`.agents/skills/subagent-driven-development/SKILL.md`) siguiendo estrictamente el plan ya diseñado en:

- **Plan Maestro Actualizado:** `SymbioLinkBrain/01-Projects/Plan-Sprint-02-Ejecucion-Por-Fases.md`
- **Nota Oficial del Sprint 02:** `SymbioLinkBrain/07-Sprints/Sprint-02-fachada-publica-perfil-y-analitica.md`
- **Índice de Memoria (Segundo Cerebro):** `SymbioLinkBrain/00-Inbox/MOC-SymbioLink.md`

### 1. Protocolo de Arranque Obligatorio (Sin excepciones)
1. Lee primero `AGENTS.md`, `SymbioLinkBrain/00-Inbox/MOC-SymbioLink.md`, `.agents/skills/subagent-driven-development/SKILL.md`, `.agents/skills/git-flow/SKILL.md` y `SymbioLinkBrain/01-Projects/Plan-Sprint-02-Ejecucion-Por-Fases.md`.
2. Lee las reglas contextuales aplicables en `.agents/rules/`:
   - `00-constitucion-arquitecto.mdc` (funciones <= 20 líneas, <= 3 parámetros, complejidad cognitiva <= 8, cero flag booleans, cero `null`/`any`, RFC 9457 `application/problem+json`).
   - `02-java-spring-ddd-hexagonal.mdc` (`ms-profile` 4 capas hexagonales en Java 27 + Spring Boot 4, 0 imports de Spring/JPA en `domain/`, Composite en `ContentBlock`, bloqueo pesimista `PESSIMISTIC_WRITE` en `entitlements_projections`, anti-IDOR obligatorio por tupla `(id, accountId)`).
   - `04-node-nestjs-gateway-eda.mdc` (`api-gateway` sin RabbitMQ; `ms-analytics` con ingesta `202 Accepted` y lecturas de dashboard O(1) sobre tablas `daily_profile_rollups` / `daily_link_rollups`).
   - `05-persistencia-seguridad-db.mdc`, `06-calidad-sonarqube-zero-warnings.mdc`, `07-obsidian-segundo-cerebro.mdc` y `09-convenciones-codigo.mdc`.
3. Inicializa el ledger de `subagent-driven-development` para `SymbioLinkBrain/01-Projects/Plan-Sprint-02-Ejecucion-Por-Fases.md` y ejecuta todas las fases de corrido sin pausar entre tareas salvo bloqueo real.

### 2. Estado de Partida en `dev` (Commit `19c1ec3` tras PR #44 y PR #45)
- **Sprint 01 cerrado (18/18 pts Done).**
- **US-09 (`apps/symbiolink-web-client` — 8 pts): `done` (PR #45).** Ya están implementados y probados con 652 tests:
  - `LinksApiClient` (`apps/symbiolink-web-client/src/app/core/services/links-api.client.ts` y `links-api.model.ts`).
  - `AnalyticsBeaconService` (`apps/symbiolink-web-client/src/app/core/services/analytics-beacon.service.ts`) integrado en SSR `/:username` junto con OpenGraph y Twitter Card.
  - Drag-and-drop accesible en `/dashboard` y `/dashboard/links`.
- **US-06 (`apps/symbiolink-ms-media` — 5 pts): Hitos A–F listos (PR #41).** `POST /api/v1/media/upload` y los primeros 14 pasos reales de `infra/scripts/verify-sprint-02-e2e.mjs` ya están funcionando contra MinIO y Postgres.
- **`apps/symbiolink-ms-payment`: Scaffold listo en Gradle (PR #44).**

### 3. Fases y Tareas a Ejecutar con Subagentes (Implementador + Revisor por Tarea)

#### Fase 0: Preparación de Rama (`git-flow` — Task 0.1)
- Crear desde `dev` (`19c1ec3`) la rama `feat/sprint-02-profile-analytics-e2e` y publicar su remoto propio:
  `git checkout -b feat/sprint-02-profile-analytics-e2e && git push -u origin feat/sprint-02-profile-analytics-e2e`.

#### Fase A: Backend `api-gateway` y `ms-profile` (Tasks A.1, A.2 y A.3 — `US-07a`, `US-07b`, `US-07c`, `T-02.1`, `T-02.9` — 8 pts)
- **Task A.1 (`api-gateway` — `T-02.1`):**
  - Abrir sin JWT y enrutar hacia `profile` (`ms-profile`) la redirección pública `GET /go/:linkId` y `GET /api/v1/go/:linkId` en `apps/symbiolink-api-gateway/src/auth/public-routes.ts` y `apps/symbiolink-api-gateway/src/proxy/service-routes.ts` con sus specs en Vitest.
- **Task A.2 (`ms-profile` Dominio Puro en Java 27 — `US-07a`, `US-07b`):**
  - Implementar en `domain/` (cero imports de Spring/JPA, validado con ArchUnit):
    - Value Objects `LinkId`, `LinkTitle` (1..128 chars), `LinkUrl` (`http://` o `https://`, <= 2048 chars) y entidad `ProfileLink` con métodos explícitos `activate()`, `deactivate()`, `update(...)`, `reorder(int)`.
    - Patrón **Composite GoF** en `domain/composite/`: `BlockId`, `BlockType`, interfaz `ContentBlock`, `LeafContentBlock` (`LINK`, `HEADER`, `SOCIALS_GROUP`, `MEDIA_EMBED`) y `ContainerContentBlock` (`CONTAINER` con validación recursiva).
    - Cuota de enlaces en `Entitlements`: admitir `maxActiveLinks == -1` (ilimitado para `PRO`/`ENTERPRISE`) o `>= 1` (`5` para `BASICO`), lanzando `LinkLimitReachedException` (`403 ERR_LINK_QUOTA_403`) al alcanzar el tope.
    - Extender `Profile` con `bio`, `avatarUrl`, `themeId`, `hideBranding`, `updateDetails(...)` y `selectTemplate(...)`.
- **Task A.3 (`ms-profile` Persistencia, Casos de Uso, AMQP Outbox/Inbox y REST — `T-02.2`, `T-02.3`, `T-02.6`, `T-02.9`):**
  - Ajustar `ck_entitlements_max_links` en `infra/database/migrations/02_symbiolink_profile_db.sql` para permitir `-1` (`max_active_links = -1 OR max_active_links >= 1`).
  - Implementar repositorios JPA (`LinkJpaEntity`, `ContentBlockJpaEntity`, `OutboxMessageJpaEntity`), relay `ProfileOutboxRelay` y casos de uso con anti-IDOR `(id, accountId)` y bloqueo pesimista `PESSIMISTIC_WRITE` sobre `entitlements_projections`.
  - **Compatibilidad obligatoria con `LinksApiClient` del `web-client` y el catálogo REST:**
    - `POST /api/v1/profiles/{id}/links` y `PATCH /api/v1/profiles/{id}/links/{linkId}` deben aceptar tanto `url` como `targetUrl` (`@JsonAlias({"url", "targetUrl"})`) y `subtitle` opcional, y responder con `{ id, profileId, title, subtitle, url, targetUrl, sortOrder, position, active, isActive }` (`201` / `403 ERR_LINK_QUOTA_403`).
    - `/api/v1/profiles/{id}/links/{linkId}/activate` y `/deactivate` deben aceptar tanto `PATCH` como `POST`.
    - `PUT /api/v1/profiles/{id}/links/reorder` (`{ linkIds: UUID[] }`), `DELETE /api/v1/profiles/{id}/links/{linkId}` (`204`), `GET /api/v1/profiles/{id}/links`.
    - `GET /api/v1/profiles`, `PATCH /api/v1/profiles/{id}/details`, `PATCH /api/v1/profiles/{id}/avatar`, `PATCH /api/v1/profiles/{id}/template`, `POST /api/v1/profiles/{id}/blocks`.
    - Consumer AMQP idempotente (`profile.entitlements-changed.queue`) en `EntitlementsChangedListener` + `SyncEntitlementsUseCase` (en downgrade a `BASICO`, desactiva enlaces activos excedentes de mayor `sort_order`).
    - Endpoint público `GET /api/v1/public/profiles/{username}` (`200 OK` solo si el perfil está `ACTIVE`, sin exponer `accountId`, con enlaces activos ordenados por `sort_order ASC`; `404 ERR_PROFILE_NOT_FOUND_404` si no existe o está `PENDING`/`SUSPENDED`).
    - Endpoint público `GET /go/{linkId}` y `GET /api/v1/go/{linkId}` (`302 Found` con cabecera `Location` al destino y escritura de `analytics.link.clicked` en `profile_infra.outbox_messages`).
    - Al reclamar `@username` (`ClaimUsernameUseCase`), publicar también `profile.created` en `profile_infra.outbox_messages` hacia `analytics.profile-mapping.queue`.
  - Verificación obligatoria: `./apps/symbiolink-ms-profile/mvnw -f apps/symbiolink-ms-profile/pom.xml clean test`.

#### Fase B: Backend `ms-analytics` e Integración en Docker Compose (Task B.1 — `US-08`, `T-02.4` — 5 pts)
- Implementar `apps/symbiolink-ms-analytics` en NestJS estricto + PostgreSQL (`pg`) + RabbitMQ (`amqplib`):
  - `POST /api/v1/analytics/visits` (público, compatible con `VisitBeaconPayload { profileId, username?, referrer? }` de `AnalyticsBeaconService`): valida `profileId` UUID (`422 ERR_VALIDATION_422` RFC 9457 si es inválido), inserta en `analytics_raw.profile_visits`, hace upsert atómico en `analytics_cqrs.daily_profile_rollups` para `CURRENT_DATE` y responde de inmediato `202 Accepted` con `{ "status": "QUEUED" }`.
  - Consumidores AMQP idempotentes (`analytics_infra.inbox_events`):
    - `analytics.profile-mapping.queue` (`profile.created`) → guarda `(profile_id, account_id, username)` en `analytics_cqrs.account_profile_mappings`.
    - `analytics.clicks.queue` (`analytics.link.clicked`) → inserta en `analytics_raw.link_clicks` y hace upsert en `analytics_cqrs.daily_link_rollups`.
  - `GET /api/v1/analytics/profiles/:id/dashboard` (autenticado con `X-Account-Id`): verifica anti-IDOR contra `account_profile_mappings` (`401` sin cabecera, `403` si pertenece a otra cuenta) y lee en O(1) exclusivamente desde `daily_profile_rollups` y `daily_link_rollups` (prohibido `COUNT(*)` sobre `analytics_raw`).
  - `GET /health` (`200 OK`).
  - Crear `apps/symbiolink-ms-analytics/.env.example`, `apps/symbiolink-ms-analytics/Dockerfile`, y registrar `ms-analytics` en `infra/docker/docker-compose.yml` y `infra/docker/docker-compose.e2e.yml` junto con `MS_ANALYTICS_URL: "http://ms-analytics:3002"` en `api-gateway`.
- Verificación obligatoria: `npm --prefix apps/symbiolink-ms-analytics run test && npm --prefix apps/symbiolink-ms-analytics run lint && npm --prefix apps/symbiolink-ms-analytics run build && node infra/scripts/check-infra-guardrails.mjs`.

#### Fase C: Runner E2E Completo (`T-02.10`) y Cierre del Sprint 02 (Task C.1)
- Implementar las aserciones puras en `infra/scripts/sprint-02-e2e-flow.mjs` (con sus tests en `sprint-02-e2e-flow.test.mjs`) y sustituir los 5 pasos `pending(...)` en `infra/scripts/verify-sprint-02-e2e.mjs` por ejecuciones reales contra el API Gateway:
  1. Crear 5 enlaces activos en el perfil (`201 Created`).
  2. Verificar el límite de 5 enlaces activos en plan `BASICO` (`403 ERR_LINK_QUOTA_403`).
  3. Consultar `GET /api/v1/public/profiles/:username` (anónimo, `200 OK`) y `GET /go/:linkId` (`302 Found`).
  4. Enviar beacon `POST /api/v1/analytics/visits` (`202 Accepted`).
  5. Consultar `GET /api/v1/analytics/profiles/:id/dashboard` con JWT (`200 OK` con visitas y clics reflejados en el rollup).
- Levantar el stack E2E con Docker Compose y ejecutar:
  `node infra/scripts/verify-sprint-02-e2e.mjs --strict-pending` → debe terminar con **19 PASS, 0 FAIL, 0 SKIP**.
- Actualizar `Sprint-02-fachada-publica-perfil-y-analitica.md` (`done_points: 26`), `Product-Backlog.md` y `MOC-SymbioLink.md` y hacer push a `origin/feat/sprint-02-profile-analytics-e2e`.

#### Fase D: Auditoría Final de Calidad y Arquitectura (Obligatoria al terminar)
Cuando termines las Fases 0, A, B y C, carga `.agents/skills/ponytail-review/SKILL.md`, `.agents/skills/sonarqube-clean-code/SKILL.md` y `.agents/skills/verification-before-completion/SKILL.md` y ejecuta una **Auditoría Completa** de todo el diff (`git diff dev...HEAD`) verificando punto por punto:
1. **Quality Gates de `AGENTS.md` §6 (14 puntos):**
   - ¿Todas las funciones nuevas/modificadas tienen <= 20 líneas, <= 3 parámetros y complejidad cognitiva <= 8?
   - ¿`domain/` en `ms-profile` tiene 0 imports de Spring/JPA (verificado con `ArchitectureTest`)?
   - ¿Todas las consultas y mutaciones de perfil/enlaces validan la tupla anti-IDOR `(id, accountId)` y usan `PESSIMISTIC_WRITE` en `entitlements_projections`?
   - ¿`ms-analytics` responde `202 Accepted` sin bloquear y consulta el dashboard en O(1) solo desde `analytics_cqrs`?
   - ¿Cero warnings de compilador/linter, cero números mágicos, cero strings duplicados (SonarQube Rating A)?
2. **Evidencia de Ejecución Real (sin asumir nada):**
   - `./apps/symbiolink-ms-profile/mvnw -f apps/symbiolink-ms-profile/pom.xml clean test`
   - `npm --prefix apps/symbiolink-api-gateway run test && npm --prefix apps/symbiolink-api-gateway run build`
   - `npm --prefix apps/symbiolink-ms-analytics run test && npm --prefix apps/symbiolink-ms-analytics run lint && npm --prefix apps/symbiolink-ms-analytics run build`
   - `npm --prefix apps/symbiolink-web-client run test -- --watch=false`
   - `node infra/scripts/check-infra-guardrails.mjs`
   - `node --test infra/scripts/sprint-02-e2e-flow.test.mjs`
   - `node infra/scripts/verify-sprint-02-e2e.mjs --strict-pending` (19/19 PASS)
3. Si encuentras cualquier hallazgo o incumplimiento durante la auditoría, corrígelo antes de cerrar, vuelve a correr las pruebas y entrega un **Informe de Auditoría Final** con tabla de evidencias y hashes de commits.
```

---

## 🔗 Navegación
- [[MOC-SymbioLink]] · [[Plan-Sprint-02-Ejecucion-Por-Fases]] · [[Sprint-02-fachada-publica-perfil-y-analitica]] · [[Product-Backlog]]
