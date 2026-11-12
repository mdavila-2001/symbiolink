---
title: "Plan Maestro de Ejecución por Fases: Sprint 02 (Actualizado tras PR #44 y PR #45)"
type: project
status: completed
tags:
  - project/sprint-02
  - project/fase-2
  - project/fase-3
  - project/fase-5
  - service/ms-profile
  - service/ms-analytics
  - service/ms-media
  - frontend/angular
  - sdd/plan
aliases:
  - "Plan Sprint 02"
  - "Plan de Ejecución Sprint 02"
date: 2026-11-11
updated: 2026-11-11
branch: "feat/sprint-02-profile-analytics-e2e"
related:
  - "[[MOC-SymbioLink]]"
  - "[[Prompt-Agente-Sprint-02-Subagent-Driven]]"
  - "[[Sprint-02-fachada-publica-perfil-y-analitica]]"
  - "[[Product-Backlog]]"
  - "[[Fase-2-Personalizacion-Perfil-y-Bloques]]"
  - "[[Fase-3-Gestion-de-Enlaces-y-Programacion]]"
  - "[[Fase-5-Visita-Publica-SSR-y-Analiticas]]"
  - "[[Catalogo-Contratos-Endpoints-REST]]"
  - "[[Catalogo-Eventos-AMQP-RabbitMQ]]"
  - "[[Especificacion-DDL-Bases-de-Datos]]"
  - "[[Spec-ms-media-Fase-2-Procesamiento-Multimedia]]"
  - "[[Estado-ms-payment-Scaffold-Gradle]]"
---

# Plan de Implementación por Fases: Sprint 02 Restante (`US-07`, `US-08`, Cierre `US-06` y E2E `T-02.10`)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Completar los 18 puntos restantes del Sprint 02 hasta alcanzar **26/26 pts Done** (implementar `ms-profile` con enlaces, árbol Composite, consumer AMQP de cuotas, lectura pública y redirección `/go/:linkId` 302; implementar `ms-analytics` con ingesta `202 Accepted` y rollups CQRS O(1) en Docker Compose; y cerrar los 5 pasos pendientes de `verify-sprint-02-e2e.mjs --strict-pending` a 19/19 PASS).

**Architecture:** Tras la fusión de los PRs `#44` (`ms-payment` scaffold) y `#45` (**US-09 `done`** en `web-client` con `LinksApiClient`, drag-and-drop en `/dashboard/links` y `AnalyticsBeaconService` en SSR), y con **US-06** (`ms-media`) ya en Hito F (14 pasos E2E reales), el trabajo restante se divide en **3 Fases de Backend e Integración E2E**: **(Fase A)** `api-gateway` + `ms-profile` (`US-07a/b/c` + `/go/:linkId`), **(Fase B)** `ms-analytics` (`US-08`) + Docker Compose, y **(Fase C)** Runner E2E (`T-02.10` con `--strict-pending` 19/19 PASS) y cierre documental en el Segundo Cerebro.

**Tech Stack:** Java 27 + Spring Boot 4.1.1 (`ms-profile`), NestJS 12 + TypeScript 6 + `pg` + `amqplib` (`api-gateway`, `ms-analytics`), Python 3.12 + Django 5 (`ms-media`), Angular 22 SSR/CSR (`web-client` ya en `done`), PostgreSQL 16 + RabbitMQ 3.13 + Redis 7.4 + MinIO.

**Spec:** [[Sprint-02-fachada-publica-perfil-y-analitica]] · [[Catalogo-Contratos-Endpoints-REST]] · [[Catalogo-Eventos-AMQP-RabbitMQ]] · [[Especificacion-DDL-Bases-de-Datos]]

---

## 📍 Estado Actual Verificado en `dev` (Commit `19c1ec3`)

| Historia / Componente | Pts | Estado en `dev` | Qué existe ya vs. qué falta |
| :--- | :---: | :---: | :--- |
| **US-09 (`web-client`)** | 8 | ✅ **`done`** (PR #45) | `LinksApiClient`, `AnalyticsBeaconService`, drag-and-drop en `LinkItemCardComponent` y `DashboardHomeContainerComponent`, ruta `/dashboard/links`, OpenGraph/Twitter Card y beacon SSR en `/:username`. **652 tests en verde.** |
| **US-06 (`ms-media`)** | 5 | 🟡 **Hitos A–F listos** (PR #41) | `POST /api/v1/media/upload` (Magic Numbers, SHA-256, WebP/GIF animado, MinIO/S3 y 14 pasos en `verify-sprint-02-e2e.mjs`). Solo falta Hito G (cierre de sprint). |
| **T-02.1 (`api-gateway`)** | — | 🟡 **Parcial** | Ya permite sin JWT `GET /api/v1/public/profiles/*` y `POST /api/v1/analytics/visits`. **Falta** abrir y enrutar `GET /go/:linkId` y `GET /api/v1/go/:linkId` hacia `ms-profile`. |
| **US-07 (`ms-profile`)** | 8 | 🔴 **Pendiente** | Hoy solo tiene Fase 1 (`POST /profiles` y `POST /profiles/:id/claim-username`). **Falta** CRUD de enlaces (`US-07a`), árbol Composite y consumer AMQP `profile.entitlements-changed.queue` (`US-07b`), lectura pública `GET /api/v1/public/profiles/:username` (`US-07c`) y redirección `GET /go/:linkId` (`T-02.9`). |
| **US-08 (`ms-analytics`)** | 5 | 🔴 **Pendiente** | Hoy es un scaffold vacío de NestJS. **Falta** `POST /api/v1/analytics/visits` (`202 Accepted`), consumers AMQP (`analytics.profile-mapping.queue`, `analytics.clicks.queue`), rollups diarios O(1), `GET /api/v1/analytics/profiles/:id/dashboard`, `Dockerfile` y servicios en `docker-compose.yml` / `docker-compose.e2e.yml`. |
| **T-02.10 (Runner E2E)** | — | 🔴 **5 pasos en `SKIP`** | En `infra/scripts/verify-sprint-02-e2e.mjs` los pasos 15 a 19 están con `pending(...)`. **Falta** implementarlos y pasar `--strict-pending` (19/19 PASS). |

---

## Global Constraints

- **Regla 00 (Clean Code & Límites):** Funciones $\le 20$ líneas, $\le 3$ parámetros, complejidad cognitiva $\le 8$, cero argumentos booleanos flag, cero `null`/`any`, errores siempre en formato **RFC 9457** (`application/problem+json` con `type`, `title`, `status`, `detail`, `instance`, `code`, `timestamp`, `traceId`).
- **Regla 02 (Java 27 Hexagonal DDD en `ms-profile`):** Cero imports de `org.springframework.*` o `jakarta.persistence.*` en `domain/` (verificado con ArchUnit). Anti-IDOR obligatorio por tupla `(profileId, accountId)` extraída de `X-Account-Id`. Bloqueo pesimista `LockModeType.PESSIMISTIC_WRITE` sobre `profile_core.entitlements_projections` antes de crear/activar enlaces.
- **Compatibilidad exacta con `LinksApiClient` y `AnalyticsBeaconService` de `web-client` (PR #45):**
  - `LinksApiClient` (`apps/symbiolink-web-client/src/app/core/models/links-api.model.ts`) envía `{ title, targetUrl, subtitle? }` y espera `{ id, title, subtitle, targetUrl, position, isActive, clicksCount }`, e invoca `POST .../activate` y `POST .../deactivate` (mientras el catálogo REST define `PATCH` y `url`/`sortOrder`/`active`). Por tanto, `ms-profile` **debe aceptar tanto `targetUrl` como `url` (`@JsonAlias({"url", "targetUrl"})`), responder con ambos campos (`targetUrl` + `url`, `position` + `sortOrder`, `isActive` + `active`), y admitir tanto `PATCH` como `POST` en `/activate` y `/deactivate`**.
  - `AnalyticsBeaconService` envía `{ profileId, username, referrer? }` a `POST /api/v1/analytics/visits` con `Content-Type: application/json`.
- **Regla 04 (NestJS Gateway & Analytics):** Gateway sin dependencia de RabbitMQ (`no-rabbitmq.spec.ts`). `ms-analytics` responde `202 Accepted` de inmediato en `POST /api/v1/analytics/visits` y lee métricas de dashboard en O(1) exclusivamente desde `analytics_cqrs.daily_profile_rollups` y `analytics_cqrs.daily_link_rollups`.
- **Regla 05 (Persistencia):** Esquemas `profile_core`/`profile_infra` y `analytics_raw`/`analytics_cqrs`/`analytics_infra`. Prohibido usar `public`. Usuarios de runtime (`profile_app_user`, `analytics_app_user`) solo ejecutan DML.
- **Regla 09 y Git Flow:** Rama creada desde `dev` con nomenclatura `feat/sprint-02-profile-analytics-e2e` y remoto propio (`git push -u origin feat/sprint-02-profile-analytics-e2e`).

## Review Focus

1. **Carrera TOCTOU en cuota de enlaces activos (`max_active_links`):** Dos peticiones concurrentes a `POST /api/v1/profiles/:id/links` o `PATCH|POST .../activate` en plan `BASICO` (límite 5; `-1` = ilimitado en `PRO`/`ENTERPRISE`) deben serializarse mediante `SELECT ... FOR UPDATE` (`PESSIMISTIC_WRITE`) sobre `profile_core.entitlements_projections` y rechazar la 6.ª con `403 ERR_LINK_QUOTA_403`.
2. **Anti-IDOR en todas las rutas de enlaces y analítica:** Si una cuenta autenticada `B` invoca `POST/PATCH/PUT/DELETE /api/v1/profiles/:id/...` o `GET /api/v1/analytics/profiles/:id/dashboard` sobre un `profileId` perteneciente a la cuenta `A`, debe recibir `403 ERR_PROFILE_ACCESS_DENIED_403`.
3. **Privacidad y estado en lectura pública (`GET /api/v1/public/profiles/:username` y `GET /go/:linkId`):** Un perfil en estado `PENDING` o `SUSPENDED` debe responder `404 ERR_PROFILE_NOT_FOUND_404`, nunca exponer `accountId`, y solo devolver enlaces con `active = true` ordenados por `sort_order ASC`.
4. **Idempotencia y orden de versión en `profile.entitlements-changed.queue`:** Si llega un `EntitlementsChangedIntegrationEvent` repetido (`eventId` ya en `profile_infra.inbox_events`) o con `version <= currentVersion`, `ms-profile` lo confirma (ACK) sin sobrescribir la proyección; si es un downgrade a `BASICO` (`maxActiveLinks = 5`), desactiva automáticamente los enlaces activos excedentes (`sort_order` mayor).
5. **Fidelidad de rollups CQRS en `ms-analytics`:** `POST /api/v1/analytics/visits` devuelve `202 Accepted` con `{ "status": "QUEUED" }` y actualiza `analytics_raw.profile_visits` + upsert atómico `ON CONFLICT (profile_id, date) DO UPDATE` en `analytics_cqrs.daily_profile_rollups`, de modo que `GET /api/v1/analytics/profiles/:id/dashboard` refleje las visitas y clics en O(1).

---

## Fase 0: Preparación de Rama (`git-flow`)

### Task 0.1: Crear y publicar la rama `feat/sprint-02-profile-analytics-e2e` desde `dev`

- [x] **Step 1: Crear rama desde el último commit de `dev` (`19c1ec3`) y publicar su remoto propio**

Run:
```bash
git checkout -b feat/sprint-02-profile-analytics-e2e
git push -u origin feat/sprint-02-profile-analytics-e2e
```
Expected: Rama `feat/sprint-02-profile-analytics-e2e` publicada y rastreando `origin/feat/sprint-02-profile-analytics-e2e`.

---

## Fase A: API Gateway (`T-02.1`) y `ms-profile` (`US-07a`, `US-07b`, `US-07c`, `T-02.9`)

### Task A.1: Apertura y enrutamiento de `GET /go/:linkId` en `api-gateway` (`T-02.1`)

**Files:**
- Modify: `apps/symbiolink-api-gateway/src/auth/public-routes.ts`
- Modify: `apps/symbiolink-api-gateway/src/auth/public-routes.spec.ts`
- Modify: `apps/symbiolink-api-gateway/src/proxy/service-routes.ts`
- Modify: `apps/symbiolink-api-gateway/src/proxy/service-routes.spec.ts`

**Interfaces:**
- Produces:
  - `isPublicRoute('GET', '/go/<linkId>') === true` y `isPublicRoute('GET', '/api/v1/go/<linkId>') === true`
  - `resolveService('/go/<linkId>') === 'profile'` y `resolveService('/api/v1/go/<linkId>') === 'profile'`

- [x] **Step 1: Escribir los tests unitarios en `public-routes.spec.ts` y `service-routes.spec.ts`**

```typescript
it('allows anonymous GET /go/:linkId and /api/v1/go/:linkId', () => {
  expect(isPublicRoute('GET', '/go/550e8400-e29b-41d4-a716-446655440000')).toBe(true);
  expect(isPublicRoute('GET', '/api/v1/go/550e8400-e29b-41d4-a716-446655440000')).toBe(true);
  expect(isPublicRoute('POST', '/go/550e8400-e29b-41d4-a716-446655440000')).toBe(false);
});

it('routes /go/:linkId and /api/v1/go/:linkId to profile service', () => {
  expect(resolveService('/go/550e8400-e29b-41d4-a716-446655440000')).toBe('profile');
  expect(resolveService('/api/v1/go/550e8400-e29b-41d4-a716-446655440000')).toBe('profile');
});
```

- [x] **Step 2: Ejecutar los tests para verificar que fallan**

Run: `npm --prefix apps/symbiolink-api-gateway run test`
Expected: FAIL en los nuevos casos de `/go/:linkId`.

- [x] **Step 3: Implementar el soporte de `/go/:linkId` en `public-routes.ts` y `service-routes.ts`**

- [x] **Step 4: Ejecutar tests, linter y build del Gateway**

Run: `npm --prefix apps/symbiolink-api-gateway run test && npm --prefix apps/symbiolink-api-gateway run lint && npm --prefix apps/symbiolink-api-gateway run build`
Expected: PASS con 0 warnings.

- [x] **Step 5: Commit**

```bash
git add apps/symbiolink-api-gateway/src/auth/public-routes.ts apps/symbiolink-api-gateway/src/auth/public-routes.spec.ts apps/symbiolink-api-gateway/src/proxy/service-routes.ts apps/symbiolink-api-gateway/src/proxy/service-routes.spec.ts
git commit -m "feat(gateway): allow and route public GET /go/:linkId redirects to ms-profile"
```

---

### Task A.2: Dominio en `ms-profile`: Enlaces (`ProfileLink`), Árbol Composite (`ContentBlock`) y Cuota de Enlaces (`US-07a`, `US-07b`)

**Files:**
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/domain/model/LinkId.java`
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/domain/model/LinkTitle.java`
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/domain/model/LinkUrl.java`
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/domain/model/ProfileLink.java`
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/domain/composite/BlockId.java`
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/domain/composite/BlockType.java`
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/domain/composite/ContentBlock.java`
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/domain/composite/LeafContentBlock.java`
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/domain/composite/ContainerContentBlock.java`
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/domain/exception/LinkLimitReachedException.java`
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/domain/exception/LinkNotFoundException.java`
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/domain/exception/ProfileNotFoundException.java`
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/domain/exception/InvalidLinkUrlException.java`
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/domain/exception/TemplateSelectionRejectedException.java`
- Modify: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/domain/model/Entitlements.java`
- Modify: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/domain/model/Profile.java`
- Test: `apps/symbiolink-ms-profile/src/test/java/org/mdavila2001/symbiolinkmsprofile/domain/model/ProfileLinkTest.java`
- Test: `apps/symbiolink-ms-profile/src/test/java/org/mdavila2001/symbiolinkmsprofile/domain/composite/ContentBlockCompositeTest.java`

**Interfaces:**
- Produces:
  - `LinkUrl(String value)`: exige esquema `http://` o `https://` y longitud $\le 2048$; lanza `InvalidLinkUrlException`.
  - `LinkTitle(String value)`: `trim()`, 1..128 caracteres.
  - `ProfileLink.createNew(ProfileId profileId, LinkTitle title, LinkUrl url, int sortOrder)` y `ProfileLink.restore(...)`, con métodos explícitos `activate()`, `deactivate()`, `update(LinkTitle title, LinkUrl url)`, `reorder(int sortOrder)`.
  - `Entitlements`: soporta `maxActiveLinks == -1` (ilimitado en `PRO`/`ENTERPRISE`) o $\ge 1$ (`BASICO` = 5); método `ensureCanActivateLink(long currentActiveLinks)` que lanza `LinkLimitReachedException` cuando `maxActiveLinks != -1 && currentActiveLinks >= maxActiveLinks`.
  - `ContentBlock` (interfaz Composite GoF con `id()`, `type()`, `sortOrder()`, `validateInvariants()`), `LeafContentBlock` (`LINK`, `HEADER`, `SOCIALS_GROUP`, `MEDIA_EMBED`) y `ContainerContentBlock` (`CONTAINER` con lista de hijos e invariante de no vacío).
  - `Profile`: añade `bio` (`Optional<String>`), `avatarUrl` (`Optional<String>`), `themeId` (`String`, default `"minimal"`), `hideBranding` (`boolean`) y métodos `updateDetails(...)` y `selectTemplate(...)`.

- [x] **Step 1: Escribir tests unitarios de dominio (`ProfileLinkTest`, `ContentBlockCompositeTest` y `EntitlementsTest`)**

- [x] **Step 2: Ejecutar `./apps/symbiolink-ms-profile/mvnw -f apps/symbiolink-ms-profile/pom.xml test` para confirmar fallo**

- [x] **Step 3: Implementar los objetos de valor, entidades de dominio, Composite y excepciones sin ningún import de Spring/JPA**

- [x] **Step 4: Ejecutar tests de dominio y `ArchitectureTest` (ArchUnit)**

Run: `./apps/symbiolink-ms-profile/mvnw -f apps/symbiolink-ms-profile/pom.xml test -Dtest=*Test`
Expected: PASS (incluyendo `ArchitectureTest`).

- [x] **Step 5: Commit**

```bash
git add apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/domain apps/symbiolink-ms-profile/src/test/java/org/mdavila2001/symbiolinkmsprofile/domain
git commit -m "feat(profile): add Link entity, Composite ContentBlock tree and link quota invariants"
```

---

### Task A.3: Persistencia JPA, Outbox y Casos de Uso de Enlaces, Cuotas AMQP, Lectura Pública y Redirección en `ms-profile` (`T-02.2`, `T-02.3`, `T-02.6`, `T-02.9`)

**Files:**
- Modify: `infra/database/migrations/02_symbiolink_profile_db.sql` (ajustar `ck_entitlements_max_links CHECK (max_active_links = -1 OR max_active_links >= 1)` de forma idempotente)
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/domain/port/LinkRepository.java`
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/domain/port/ContentBlockRepository.java`
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/application/port/OutboxEventPublisher.java`
- Modify: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/domain/port/ProfileRepository.java`
- Modify: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/domain/port/EntitlementsRepository.java`
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/infrastructure/persistence/LinkJpaEntity.java`
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/infrastructure/persistence/LinkJpaRepository.java`
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/infrastructure/persistence/ContentBlockJpaEntity.java`
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/infrastructure/persistence/ContentBlockJpaRepository.java`
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/infrastructure/persistence/OutboxMessageJpaEntity.java`
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/infrastructure/persistence/OutboxMessageJpaRepository.java`
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/infrastructure/adapter/JpaLinkRepositoryAdapter.java`
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/infrastructure/adapter/JpaContentBlockRepositoryAdapter.java`
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/infrastructure/adapter/JpaOutboxEventPublisherAdapter.java`
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/infrastructure/messaging/ProfileOutboxRelay.java`
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/application/usecase/ManageLinksUseCase.java`
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/application/usecase/CustomizeProfileUseCase.java`
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/application/usecase/SyncEntitlementsUseCase.java`
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/application/usecase/GetPublicProfileUseCase.java`
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/presentation/messaging/EntitlementsChangedListener.java`
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/presentation/controller/ProfileLinksController.java`
- Create: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/presentation/controller/PublicProfileController.java`
- Modify: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/presentation/controller/ProfileController.java`
- Modify: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/infrastructure/config/SecurityConfig.java` (permitir anónimo en `/api/v1/public/profiles/**`, `/go/**` y `/api/v1/go/**`)
- Modify: `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/presentation/handler/GlobalExceptionHandler.java` y `ProblemCode.java`

**Interfaces:**
- Contratos REST exactos expuestos por `ms-profile` (compatibles tanto con [[Catalogo-Contratos-Endpoints-REST]] como con `LinksApiClient` del `web-client`):
  - `GET /api/v1/profiles` → `200 OK` lista de perfiles de la cuenta autenticada (`X-Account-Id`).
  - `PATCH /api/v1/profiles/{id}/details` (`{ displayName, bio, avatarUrl }`) → `200 OK ProfileResponse` / `403 ERR_PROFILE_ACCESS_DENIED_403`.
  - `PATCH /api/v1/profiles/{id}/avatar` (`{ avatarUrl }`) → `200 OK ProfileResponse` (valida prefijo `/<accountId>/<profileId>/` o URL `https://`).
  - `PATCH /api/v1/profiles/{id}/template` (`{ themeId, premiumRequired? }`) → `200 OK ProfileResponse` / `403 ERR_TEMPLATE_REJECTED_403`.
  - `POST /api/v1/profiles/{id}/blocks` (`{ type, sortOrder, parentBlockId?, configuration }`) → `201 Created BlockResponse`.
  - `GET /api/v1/profiles/{id}/links` → `200 OK List<LinkResponse>` (validando `(id, accountId)`).
  - `POST /api/v1/profiles/{id}/links` (acepta `{ title, url }` o `{ title, targetUrl, subtitle? }`) → `201 Created LinkResponse { id, profileId, title, url, targetUrl, sortOrder, position, active, isActive }` / `403 ERR_LINK_QUOTA_403` / `403 ERR_PROFILE_ACCESS_DENIED_403` / `422 ERR_VALIDATION_422`.
  - `PATCH /api/v1/profiles/{id}/links/{linkId}` (acepta `{ title?, url?, targetUrl? }`) → `200 OK LinkResponse`.
  - `PATCH` y `POST /api/v1/profiles/{id}/links/{linkId}/activate` → `200 OK LinkResponse` / `403 ERR_LINK_QUOTA_403`.
  - `PATCH` y `POST /api/v1/profiles/{id}/links/{linkId}/deactivate` → `200 OK LinkResponse`.
  - `PUT /api/v1/profiles/{id}/links/reorder` (`{ linkIds: UUID[] }`) → `200 OK List<LinkResponse>`.
  - `DELETE /api/v1/profiles/{id}/links/{linkId}` → `204 No Content`.
  - `GET /api/v1/public/profiles/{username}` → `200 OK PublicProfileResponse { id, username, displayName, bio, avatarUrl, themeId, hideBranding, links: PublicLinkItem[], blocks: PublicBlockItem[] }` / `404 ERR_PROFILE_NOT_FOUND_404` si no existe o no está `ACTIVE`.
  - `GET /go/{linkId}` y `GET /api/v1/go/{linkId}` → `302 Found` con cabecera `Location: <url>` y publicación en Outbox de `analytics.link.clicked` (`{ eventId, eventType: "analytics.link.clicked", aggregateId: linkId, occurredAt, payload: { linkId, profileId, referrer, userAgent } }`).
  - Al reclamar `@username` (`ClaimUsernameUseCase`), publicar también `profile.created` en `profile_infra.outbox_messages` (`{ eventId, eventType: "profile.created", aggregateId: profileId, occurredAt, payload: { profileId, accountId, username } }`) hacia `analytics.profile-mapping.queue`.

- [x] **Step 1: Escribir tests unitarios y de integración en `ms-profile` (`ManageLinksUseCaseTest`, `SyncEntitlementsUseCaseTest`, `GetPublicProfileUseCaseTest`, `ProfileLinksControllerTest`)**

- [x] **Step 2: Ejecutar `./apps/symbiolink-ms-profile/mvnw -f apps/symbiolink-ms-profile/pom.xml test` y verificar fallo**

- [x] **Step 3: Implementar repositorios JPA, casos de uso, listeners AMQP, Outbox relay y controladores REST cumpliendo Reglas 00, 02 y 06**

- [x] **Step 4: Ejecutar la suite completa de `ms-profile`**

Run: `./apps/symbiolink-ms-profile/mvnw -f apps/symbiolink-ms-profile/pom.xml clean test`
Expected: `BUILD SUCCESS`, 0 errores, 0 warnings.

- [x] **Step 5: Commit**

```bash
git add infra/database/migrations/02_symbiolink_profile_db.sql apps/symbiolink-ms-profile
git commit -m "feat(profile): implement link CRUD, quota consumer, public profile view and /go/:linkId redirect"
```

---

## Fase B: Microservicio `ms-analytics` (`US-08`, `T-02.4`) e Integración en Docker Compose

### Task B.1: Implementar `ms-analytics` (Ingesta `202 Accepted`, Consumidores AMQP y Rollups CQRS O(1)) y registrar en Compose

**Files:**
- Modify: `apps/symbiolink-ms-analytics/package.json` (añadir `pg`, `amqplib` y `@types/pg`, `@types/amqplib`)
- Create: `apps/symbiolink-ms-analytics/.env.example`
- Create: `apps/symbiolink-ms-analytics/Dockerfile`
- Create: `apps/symbiolink-ms-analytics/src/config/analytics-config.ts`
- Create: `apps/symbiolink-ms-analytics/src/common/problem-details.filter.ts`
- Create: `apps/symbiolink-ms-analytics/src/domain/analytics-models.ts`
- Create: `apps/symbiolink-ms-analytics/src/domain/analytics-repository.port.ts`
- Create: `apps/symbiolink-ms-analytics/src/infrastructure/postgres-analytics.repository.ts`
- Create: `apps/symbiolink-ms-analytics/src/infrastructure/amqp-analytics.consumer.ts`
- Create: `apps/symbiolink-ms-analytics/src/application/register-visit.use-case.ts`
- Create: `apps/symbiolink-ms-analytics/src/application/record-link-click.use-case.ts`
- Create: `apps/symbiolink-ms-analytics/src/application/get-profile-dashboard.use-case.ts`
- Create: `apps/symbiolink-ms-analytics/src/presentation/analytics.controller.ts`
- Modify: `apps/symbiolink-ms-analytics/src/app.module.ts`
- Modify: `apps/symbiolink-ms-analytics/src/main.ts`
- Modify: `infra/docker/docker-compose.yml` y `infra/docker/docker-compose.e2e.yml`
- Test: `apps/symbiolink-ms-analytics/src/presentation/analytics.controller.spec.ts`
- Test: `apps/symbiolink-ms-analytics/src/application/analytics-use-cases.spec.ts`

**Interfaces:**
- `POST /api/v1/analytics/visits` (público, compatible con `AnalyticsBeaconService` que envía `{ profileId, username?, referrer?, userAgent?, countryCode?, deviceType? }`):
  - Valida `profileId` UUID (`422 ERR_VALIDATION_422` RFC 9457 si es inválido).
  - Inserta en `analytics_raw.profile_visits` y ejecuta upsert atómico en `analytics_cqrs.daily_profile_rollups (profile_id, date, total_visits, unique_visitors)` para `CURRENT_DATE`.
  - Responde de inmediato `202 Accepted` con `{ status: "QUEUED" }`.
- `GET /api/v1/analytics/profiles/:id/dashboard` (autenticado con `X-Account-Id`):
  - Verifica propiedad en `analytics_cqrs.account_profile_mappings` (`401 ERR_UNAUTHENTICATED_401` si falta `X-Account-Id`; `403 ERR_PROFILE_ACCESS_DENIED_403` si el `profile_id` está mapeado a otro `account_id`).
  - Lee exclusivamente de `analytics_cqrs.daily_profile_rollups` y `analytics_cqrs.daily_link_rollups` (O(1) por clave primaria) y devuelve:
    `{ profileId, totalVisits, uniqueVisitors, totalClicks, dailyMetrics: [{ date, totalVisits, uniqueVisitors }], linkMetrics: [{ linkId, totalClicks }] }`.
- Consumidores AMQP idempotentes (`analytics_infra.inbox_events`):
  - `analytics.profile-mapping.queue` (`profile.created`): guarda `(profile_id, account_id, username)` en `analytics_cqrs.account_profile_mappings`.
  - `analytics.clicks.queue` (`analytics.link.clicked`): inserta en `analytics_raw.link_clicks` y hace upsert en `analytics_cqrs.daily_link_rollups (link_id, profile_id, date, total_clicks)`.
- `GET /health`: responde `200 OK` `{ status: "UP" }`.

- [x] **Step 1: Escribir tests unitarios en `analytics-use-cases.spec.ts` y `analytics.controller.spec.ts`**

- [x] **Step 2: Ejecutar `npm --prefix apps/symbiolink-ms-analytics run test` para confirmar fallo**

- [x] **Step 3: Implementar dominio, casos de uso, repositorio Postgres (`pg`), consumidor RabbitMQ (`amqplib`), controlador y Dockerfile**

- [x] **Step 4: Añadir `ms-analytics` a `infra/docker/docker-compose.yml` y `infra/docker/docker-compose.e2e.yml` y `MS_ANALYTICS_URL: "http://ms-analytics:3002"` en `api-gateway`**

- [x] **Step 5: Ejecutar tests, linter, build y `check-infra-guardrails.mjs`**

Run:
```bash
npm --prefix apps/symbiolink-ms-analytics run test
npm --prefix apps/symbiolink-ms-analytics run lint
npm --prefix apps/symbiolink-ms-analytics run build
node infra/scripts/check-infra-guardrails.mjs
```
Expected: Todos en `PASS`, 0 warnings.

- [x] **Step 6: Commit**

```bash
git add apps/symbiolink-ms-analytics infra/docker/docker-compose.yml infra/docker/docker-compose.e2e.yml
git commit -m "feat(analytics): implement 202 visit ingestion, AMQP click consumer, O(1) rollups and Docker service"
```

---

## Fase C: Runner E2E Completo (`T-02.10`) y Cierre del Sprint 02 (26/26 pts)

### Task C.1: Completar los 5 pasos pendientes en `verify-sprint-02-e2e.mjs` y verificar `19/19 PASS` con `--strict-pending`

**Files:**
- Modify: `infra/scripts/sprint-02-e2e-flow.mjs`
- Modify: `infra/scripts/sprint-02-e2e-flow.test.mjs`
- Modify: `infra/scripts/verify-sprint-02-e2e.mjs`
- Modify: `SymbioLinkBrain/07-Sprints/Sprint-02-fachada-publica-perfil-y-analitica.md`
- Modify: `SymbioLinkBrain/07-Sprints/Product-Backlog.md`
- Modify: `SymbioLinkBrain/00-Inbox/MOC-SymbioLink.md`

**Interfaces:**
- Reemplazar los 5 pasos `pending(...)` en `infra/scripts/verify-sprint-02-e2e.mjs` (líneas 229–233) por pasos reales:
  1. `POST /profiles/:id/links: crear enlaces`: crea 5 enlaces activos en el perfil (`201 Created`), reordena y actualiza uno.
  2. `POST /profiles/:id/links: limite de 5 en BASICO (403)`: intenta crear un 6.º enlace activo en plan `BASICO` y verifica `403 ERR_LINK_QUOTA_403` RFC 9457.
  3. `GET /public/profiles/:username (anonimo)`: consulta sin token `GET /api/v1/public/profiles/:username`, verifica `200 OK` con los 5 enlaces ordenados y sin `accountId`, y verifica que `GET /go/:linkId` responde `302 Found` hacia la URL destino.
  4. `POST /analytics/visits: beacon 202`: envía `POST /api/v1/analytics/visits` sin token y verifica `202 Accepted` `{ status: "QUEUED" }`.
  5. `GET /analytics/profiles/:id/dashboard: rollup`: consulta con JWT `GET /api/v1/analytics/profiles/:id/dashboard` y verifica `200 OK` con `totalVisits >= 1` y `totalClicks >= 1`.

- [x] **Step 1: Escribir los tests unitarios de las nuevas aserciones puras en `infra/scripts/sprint-02-e2e-flow.test.mjs`**

Run: `node --test infra/scripts/sprint-02-e2e-flow.test.mjs`
Expected: FAIL antes de implementar las funciones en `sprint-02-e2e-flow.mjs`.

- [x] **Step 2: Implementar los helpers puros en `sprint-02-e2e-flow.mjs` y los 5 pasos reales en `verify-sprint-02-e2e.mjs`**

- [x] **Step 3: Ejecutar tests del runner y levantar el stack Docker Compose E2E para verificar los 19 pasos con `--strict-pending`**

Run:
```bash
node --test infra/scripts/sprint-02-e2e-flow.test.mjs
node infra/scripts/check-infra-guardrails.mjs
docker compose --env-file infra/docker/e2e.env -f infra/docker/docker-compose.yml -f infra/docker/docker-compose.e2e.yml --profile apps up -d --build --wait
node infra/scripts/verify-sprint-02-e2e.mjs --strict-pending
```
Expected: `19 PASS, 0 FAIL, 0 SKIP` (código de salida `0`).

- [x] **Step 4: Actualizar `Sprint-02-fachada-publica-perfil-y-analitica.md` (`done_points: 26`), `Product-Backlog.md` (`US-06`, `US-07`, `US-08`, `US-09` en `done`) y `MOC-SymbioLink.md` con la evidencia verificada y hacer commit + push**

```bash
git add infra/scripts SymbioLinkBrain
git commit -m "test(e2e): complete sprint 02 e2e runner steps and record 26/26 done points in vault"
git push origin feat/sprint-02-profile-analytics-e2e
```

---

## ✅ Ledger de Ejecución (`subagent-driven-development` — 26/26 pts `done`)

- [x] Task 0.1: Preparación de Rama y Publicación remota (`feat/sprint-02-profile-analytics-e2e`)
- [x] Task A.1: API Gateway: Apertura de Rutas Públicas (`/go/:linkId`, `/api/v1/go/:linkId`, etc.)
- [x] Task A.2: `ms-profile` Dominio Puro en Java 27 (Composite Pattern, Entitlements cuota -1, Enlaces, Tests ArchUnit/Unit)
- [x] Task A.3: `ms-profile` Persistencia, Casos de Uso, AMQP Outbox/Inbox y Endpoints REST (`/links`, `/go/:linkId`, `/public/profiles/:username`)
- [x] Task B.1: `ms-analytics` Backend NestJS, Ingesta 202, Rollups CQRS O(1), Dockerfile, Docker Compose
- [x] Task C.1: Runner E2E (`verify-sprint-02-e2e.mjs` 19 PASS, 0 FAIL) y Cierre de Documentación del Sprint 02
- [x] Task D.1: Auditoría Final Ponytail Review, SonarQube Clean Code y Verification Before Completion

---

## 🔗 Navegación
- [[MOC-SymbioLink]] · [[Prompt-Agente-Sprint-02-Subagent-Driven]] · [[Prompt-Correccion-Auditoria-Sprint-02]] · [[Sprint-02-fachada-publica-perfil-y-analitica]] · [[Product-Backlog]] · [[Catalogo-Contratos-Endpoints-REST]] · [[Catalogo-Eventos-AMQP-RabbitMQ]]
