---
title: "Sprint 02: Perfil, Enlaces, Fachada Pública y Analítica"
type: sprint
status: completed
sprint: 2
goal: "Un usuario autenticado gestiona su perfil y sus enlaces (creación, edición, activación y reordenamiento con bloqueo pesimista y anti-IDOR), sube avatares optimizados WebP con deduplicación en MinIO, y su fachada pública /:username se renderiza en SSR con metadatos OpenGraph registrando analítica no bloqueante (202 Accepted) y redirección /go/:linkId."
start: 2026-11-16
end: 2026-11-29
committed_points: 26
done_points: 26
tags:
  - project/sprint-02
  - service/ms-profile
  - service/ms-analytics
  - service/ms-media
  - frontend/angular
  - gateway/routing
aliases:
  - "Sprint 2"
  - "Sprint 02"
  - "Sprint 02: Perfil, Enlaces y Fachada Pública"
date: 2026-11-05
updated: 2026-11-13
related:
  - "[[Product-Backlog]]"
  - "[[MOC-SymbioLink]]"
  - "[[Sprint-01-identidad-planes-diseno-componentes]]"
  - "[[Fase-2-Personalizacion-Perfil-y-Bloques]]"
  - "[[Fase-3-Gestion-de-Enlaces-y-Programacion]]"
  - "[[Fase-5-Visita-Publica-SSR-y-Analiticas]]"
  - "[[Catalogo-Contratos-Endpoints-REST]]"
  - "[[ADR-005-Gateway-Redis-Fail-Closed-y-Layerbase]]"
  - "[[ADR-013-ms-profile-Identidad-por-Cabecera-y-Cuota-No-Lista]]"
  - "[[ADR-014-Integracion-E2E-Proxy-SSR-ms-profile-en-Compose-y-Postgres-Desechable]]"
  - "[[ADR-015-ms-template-Arquitectura-Hexagonal-y-Outbox]]"
  - "[[Identidad-Visual-Logo-Simbionte-Venom-90s]]"
  - "[[Sprints.base]]"
---

# 🏃 Sprint 02: Perfil, Enlaces, Fachada Pública y Analítica

> [!IMPORTANT]
> **Sprint Goal Oficial:** Un usuario autenticado gestiona su perfil y sus enlaces (creación, edición, activación y reordenamiento con bloqueo pesimista y anti-IDOR), sube avatares optimizados WebP con deduplicación en MinIO, y su fachada pública `/:username` se renderiza en SSR con metadatos OpenGraph registrando analítica no bloqueante (`202 Accepted`) y redirección `/go/:linkId`.

---

## 📍 Estado de entrada (Cierre formal de Sprint 01 y Branding en `dev`)

- **Sprint 00:** 10/10 pts. Infraestructura Zero-Trust ([[US-01]]) y API Gateway ([[US-02]]) cerrados con SonarQube Rating A.
- **Sprint 01:** 18/18 pts Done. Integrado y verificado en `dev`:
  - `ms-identity` ([[US-03]], 8 pts): Registro Argon2id, JWT RS256, rotación de refresh tokens, logout en Redis y Outbox Relay.
  - `ms-plan` ([[US-04]], 5 pts): Estrategias (`BASICO`, `PRO`, `ENTERPRISE`), Inbox consumer idempotente, `GET /plans/me`, Upgrade/Downgrade con Outbox transaccional.
  - `ms-template`, `ms-profile` y `web-client` ([[US-05]], 5 pts): Catálogo de temas con `$jsonSchema` en MongoDB Atlas y outbox ([[ADR-015-ms-template-Arquitectura-Hexagonal-y-Outbox]]); alta inicial de perfil con bloqueo pesimista y anti-IDOR ([[ADR-013-ms-profile-Identidad-por-Cabecera-y-Cuota-No-Lista]]); componentes Angular 22+ `OnPush` con Signals y servicios HTTP ([[ADR-012-web-client-Sesion-con-Signals-Interceptores-RFC-9457-y-Guard]]).
  - Walking Skeleton E2E 10/10 verificado en Docker Compose ([[ADR-014-Integracion-E2E-Proxy-SSR-ms-profile-en-Compose-y-Postgres-Desechable]]).
- **Identidad de Marca y Favicon:** Sistema de identidad visual del simbionte Venom de los 90s, vector SVG y favicon multirresolución integrados en `dev` ([[Identidad-Visual-Logo-Simbionte-Venom-90s]]).
- **Historial de velocidad:** 2 sprints cerrados (10 pts + 18 pts). **Promedio histórico: 14 pts/sprint**.
- **Compromiso Sprint 02:** **26 puntos de historia** distribuidos en 4 microservicios y el cliente web.

---

## 👥 Dinámica de Equipo (4 Desarrolladores — Distribución Full-Stack Cruzada)

El equipo de 4 ingenieros asume responsabilidades full-stack cruzadas coordinadas por hitos para eliminar cuellos de botella:

### 1. Sebastián (Backend `ms-profile` en Java 27 + Spring Boot 4.x — Lead de Dominio de Perfil)
- **Semana 1 (Núcleo de Dominio & Enlaces):**
  - Implementación del patrón Composite para enlaces y bloques de contenido en `ms-profile` (**US-07a**, **US-07b**).
  - Consumidor AMQP de `profile.entitlements-changed.queue` para actualizar cuotas dinámicamente con bloqueo pesimista `PESSIMISTIC_WRITE`.
  - Endpoints protegidos con verificación obligatoria anti-IDOR `(id, accountId)`: `POST /links`, `PATCH /links/:linkId`, `DELETE /links/:linkId`, `PUT /links/reorder`.
- **Semana 2 (Consulta Pública & Redirección):**
  - Implementación del endpoint público `GET /api/v1/public/profiles/:username` (**US-07c**) con DTO sanitizado (sin datos privados de cuenta).
  - Endpoint de redirección corta `GET /go/:linkId` (HTTP 302 Found) hacia la URL destino emitiendo telemetría hacia `ms-analytics`.

### 2. Mario (Backend `api-gateway` y `ms-analytics` — Lead de Enrutamiento y Telemetría)
- **Semana 1 (Gateway & Ingesta Asíncrona):**
  - Apertura de rutas públicas en `symbiolink-api-gateway` sin exigir token JWT (`GET /api/v1/public/**`, `POST /api/v1/analytics/visits`, `GET /go/:linkId`).
  - Desarrollo de **US-08** en `ms-analytics`: Endpoint de ingesta no bloqueante `POST /api/v1/analytics/visits` respondiendo de inmediato con `202 Accepted` e inserción en tabla raw.
- **Semana 2 (CQRS Rollups & Analytics API):**
  - Proceso de agregación de métricas a la tabla `daily_profile_metrics` (visitas y clics únicos por perfil/enlace).
  - Endpoint de consulta O(1) `GET /api/v1/analytics/profiles/:id/dashboard`.
  - Asistencia a Sebastián en la captura del evento de redirección en `/go/:linkId`.

### 3. Laura (Backend `ms-media` & QA de Integración — Lead de Multimedia)
- **Semana 1 (Aduana Multimedia — US-06):**
  - Desarrollo en Python 3.12 / Django Clean de la aduana multimedia: inspección binaria de Magic Numbers (primeros 2048 bytes), deduplicación por hash SHA-256 en chunks de 64KB, optimización y compresión a WebP (calidad 85) con Pillow.
  - Almacenamiento S3 presigned en MinIO local (`symbiolink-media`).
- **Semana 2 (Endpoints & Conexión de Perfil):**
  - Endpoint `POST /api/v1/media/upload` con tipado estricto `mypy --strict` al 100% y tests con `pytest`.
  - Integración del avatar de perfil entre `ms-profile` y las URLs de `ms-media`.

### 4. Marcelo (Frontend `symbiolink-web-client` en Angular 22+ — Lead de Frontend Angular)
- **Semana 1 (Dashboard de Enlaces CSR):**
  - Contenedor y Smart Component de gestión de enlaces en `/dashboard/links` (Zona B CSR).
  - Integración de los componentes Stitch creados en Sprint 01, drag-and-drop para reordenamiento y feedback visual de cuota reactiva con Signals (`computed()`).
- **Semana 2 (Fachada Pública SSR & Beacon):**
  - Implementación de la vista pública `/:username` en Zona A SSR con `@angular/ssr`, inyección de meta-tags OpenGraph y JSON-LD (**US-09a**).
  - Emisión de beacon asíncrono no bloqueante hacia `POST /api/v1/analytics/visits` sin degradar el First Contentful Paint (FCP).

---

## 📋 Sprint Backlog Comprometido (26 Puntos)

| ID | Historia de Usuario | Pts | Responsable | Servicio Principal | Estado |
| :--- | :--- | :---: | :--- | :--- | :---: |
| **US-07** | **Núcleo de Perfil Multi-Perfil 1:N y Anti-IDOR**<br>Composite de enlaces y bloques, bloqueo pesimista de cuotas, listener AMQP `entitlements.changed` y anti-IDOR `(id, accountId)`. | 8 | Sebastián | `apps/symbiolink-ms-profile` | `done` |
| **US-09** | **Frontend Web Angular SSR Público y Dashboard CSR**<br>Fachada SSR en `/:username` con OpenGraph/JSON-LD, beacon analítico y Dashboard CSR de gestión de enlaces con drag-and-drop. | 8 | Marcelo | `apps/symbiolink-web-client` | `done` |
| **US-08** | **Ingesta 202 y Rollups Analíticos CQRS**<br>Ingesta no bloqueante `202 Accepted` de visitas/clics en Postgres y rollups diarios agregados para consulta O(1). | 5 | Mario | `apps/symbiolink-ms-analytics` | `done` |
| **US-06** | **Procesamiento y Deduplicación Multimedia**<br>Magic numbers (2048 B), hash SHA-256 en chunks 64KB, compresión WebP con Pillow y upload S3 en MinIO. | 5 | Laura | `apps/symbiolink-ms-media` | `done` |

### División Funcional de Historias (Sub-historias)

| Código | Descripción y Alcance | Contratos HTTP / AMQP Relacionados |
| :--- | :--- | :--- |
| **US-07a** | Gestión de enlaces: crear, actualizar, activar, desactivar, reordenar y borrar. | `POST /api/v1/profiles/:id/links`, `PATCH …/links/:linkId`, `…/activate`, `…/deactivate`, `PUT …/links/reorder`, `DELETE …/links/:linkId` |
| **US-07b** | Bloques de contenido, personalización y sincronización de cuotas. | `PATCH /api/v1/profiles/:id/details`, `POST …/blocks`, `PATCH …/template`, `profile.entitlements-changed.queue` |
| **US-07c** | Lectura pública desinfectada y política de perfil. | `GET /api/v1/public/profiles/:username` |
| **US-09a** | Fachada SSR pública `/:username` y beacon de visita. | `POST /api/v1/analytics/visits`, metadatos OpenGraph y schema.org JSON-LD |
| **US-09b** | Dashboard CSR del editor de enlaces con Signals. | Consume endpoints de **US-07a** con manejo reactivo de cuota |

---

## 🛠️ Desglose de Tareas, Orden de Ejecución y Dependencias

```mermaid
flowchart TD
    subgraph Hito1 ["Hito 1 (Días 1-6): Núcleo de Backend y Datos"]
        T1["1.1 Gateway: Apertura de Rutas Públicas (Mario)"]
        T2["1.2 ms-profile: US-07a CRUD Enlaces + US-07b Listener Cuotas (Sebastián)"]
        T3["1.3 ms-analytics: US-08 Ingesta 202 y Rollups (Mario)"]
        T4["1.4 ms-media: US-06 Magic Numbers, WebP y MinIO (Laura)"]
    end

    subgraph Hito2 ["Hito 2 (Días 7-12): Fachada Pública y Dashboard Web"]
        T5["2.1 ms-profile: US-07c Lectura Pública GET /public/profiles/:username (Sebastián)"]
        T6["2.2 web-client: US-09a Fachada Pública SSR /:username + Beacon (Marcelo)"]
        T7["2.3 web-client: US-09b Dashboard CSR Editor de Enlaces (Marcelo)"]
        T8["2.4 ms-profile / ms-analytics: Redirección /go/:linkId (302) (Sebastián + Mario)"]
    end

    subgraph Hito3 ["Hito 3 (Días 13-14): E2E y Quality Gate"]
        T9["3.1 Runner E2E Completo: Visita SSR -> Clic -> Analítica -> Rollup (Equipo)"]
        T10["3.2 Quality Gate Final: SonarQube A, 0 warnings, Vitest/JUnit (Equipo)"]
    end

    T1 --> T5
    T2 --> T5
    T2 --> T7
    T5 --> T6
    T3 --> T6
    T2 --> T8
    T3 --> T8
    T6 --> T9
    T7 --> T9
    T8 --> T9
    T4 --> T9
    T9 --> T10
```

### Matriz Detallada de Tareas (T-02.1 a T-02.10)

| ID Tarea | Alcance y Entregables | Responsable | Pre-requisitos | Bloquea a |
| :---: | :--- | :--- | :--- | :--- |
| **T-02.1** | **API Gateway: Apertura de Rutas Públicas**<br>Configurar `ReverseProxyController` para permitir sin token JWT: `GET /api/v1/public/**`, `POST /api/v1/analytics/visits`, `GET /go/:linkId`. | **Mario** | Ninguna (Inicia Día 1) | T-02.5, T-02.6 |
| **T-02.2** | **`ms-profile` (US-07a): CRUD de Enlaces y Composite**<br>Entidades de dominio puro `Link` y composite `ContentBlock`. Casos de uso con anti-IDOR `(id, accountId)`: `CreateLink`, `UpdateLink`, `ActivateLink`, `DeactivateLink`, `ReorderLinks`, `DeleteLink`. | **Sebastián** | Ninguna (Inicia Día 1) | T-02.5, T-02.7 |
| **T-02.3** | **`ms-profile` (US-07b): Consumer AMQP de Cuotas**<br>Listener idempotente en `profile.entitlements-changed.queue` para actualizar proyección de cuotas (`max_active_links`, `max_profiles`) con bloqueo pesimista `PESSIMISTIC_WRITE`. | **Sebastián** | Eventos emitidos por `ms-plan` (Sprint 01) | T-02.2, T-02.7 |
| **T-02.4** | **`ms-analytics` (US-08): Ingesta 202 y Rollup**<br>Recepción no bloqueante en NestJS `POST /api/v1/analytics/visits` respondiendo `202 Accepted` de inmediato con almacenamiento en `analytics_raw.event_logs`. Rollups periódicos a `daily_profile_metrics`. | **Mario** | Ninguna (Inicia Día 1) | T-02.6, T-02.8 |
| **T-02.5** | **`ms-media` (US-06): Aduana Multimedia**<br>Inspección MIME con Magic Numbers (2048 B), hash SHA-256 en chunks 64KB, pipeline WebP con Pillow y presigned URLs hacia MinIO local. Endpoint `POST /api/v1/media/upload`. | **Laura** | MinIO local (infraestructura) | T-02.9 |
| **T-02.6** | **`ms-profile` (US-07c): Consulta Pública de Perfil**<br>Endpoint `GET /api/v1/public/profiles/:username` resolviendo perfil activo, plantilla asociada y enlaces ordenados (excluyendo datos sensibles). Retorna `404` si está suspendido o no existe. | **Sebastián** | T-02.1, T-02.2 | T-02.6 |
| **T-02.7** | **`web-client` (US-09a): Fachada Pública SSR**<br>Ruta Angular 22+ `/:username` renderizada en servidor (`@angular/ssr`), inyección dinámica de meta-tags OpenGraph y JSON-LD, diseño mobile-first y beacon no bloqueante a `ms-analytics`. | **Marcelo** | T-02.1, T-02.6 | T-02.9 |
| **T-02.8** | **`web-client` (US-09b): Dashboard CSR de Enlaces**<br>Ruta `/dashboard/links` en Zona B CSR: listado reactivo con Signals, switch de activación, drag-and-drop de reordenamiento e indicador visual de cuota (ej. 3/5 enlaces). | **Marcelo** | T-02.2 | T-02.9 |
| **T-02.9** | **Redirección `/go/:linkId` (302) y Telemetría de Clics**<br>Resolución de enlace por ID en `ms-profile`, redirección HTTP 302 Found al destino real y disparo de evento asíncrono de clic hacia `ms-analytics`. | **Sebastián + Mario** | T-02.2, T-02.4 | T-02.9 |
| **T-02.10** | **Integración E2E Completa y Quality Gate**<br>Ejecución del runner `infra/scripts/verify-sprint-02-e2e.mjs` contra Docker Compose real. Verificación de Quality Gates (`AGENTS.md` §6): SonarQube Rating A, 0 warnings, cobertura F.I.R.S.T. | **Todo el equipo** | Todas las anteriores | Cierre Sprint 02 |

---

## 🚧 Riesgos Identificados y Estrategias de Mitigación

1. **Riesgo: Bloqueo de la Fachada Pública SSR por latencia de analítica.**
   - *Mitigación:* `ms-analytics` responde estrictamente `202 Accepted` de forma asíncrona. En el frontend, el beacon se emite mediante `navigator.sendBeacon` o `fetch(..., { keepalive: true })` en segundo plano sin bloquear el render inicial.
2. **Riesgo: Carrera de concurrencia en la cuota de enlaces.**
   - *Mitigación:* Bloqueo pesimista `PESSIMISTIC_WRITE` en `profile_infra.entitlements_projections` al crear o activar enlaces (`ActivateLinkUseCase`), respondiendo `403 LinkLimitReached` si se sobrepasa la cuota.
3. **Riesgo: Vulnerabilidad IDOR en operaciones de enlaces.**
   - *Mitigación:* Toda mutación y lectura en `ms-profile` valida obligatoriamente la tupla `(profileId, accountId)` obtenida de la cabecera confiable `X-Account-Id` inyectada por el Gateway.
4. **Riesgo: Archivos maliciosos camuflados por extensión.**
   - *Mitigación:* Validación binaria estricta de Magic Numbers (primeros 2048 bytes) descartando la extensión declarada en `ms-media`.

---

## ❓ Decisiones del Product Owner

- [x] Sprint Goal aprobado y formalizado (PO, 2026-11-10).
- [x] Backlog de Sprint 02 comprometido en 26 puntos (US-06, US-07, US-08, US-09).
- [x] Rutas públicas del Gateway (`/public/**`, `/analytics/**`, `/go/**`) aprobadas sin autenticación JWT obligatoria.
- [x] Se mantiene la programación temporal de enlaces (`PATCH /links/:id/schedule`) y `HideBranding` para el **Sprint 03** (Fase 4 Avanzada / Planes PRO).
- [x] **US-08 la implementó Sebastián**, no Mario (PO, 2026-11-13: aceptado). Mario queda a cargo del **Sprint 03**. La atribución real de la historia es de Sebastián.
- [x] La **ingesta síncrona** de `POST /api/v1/analytics/visits` se registra como deuda técnica [[Product-Backlog#Deuda técnica|DT-01]] (PO, 2026-11-13), con responsable Mario en el Sprint 03.
- [x] Sin CI de GitHub (facturación): toda verificación es local con Docker (PO, 2026-11-13; PR #48).

---

## 📅 Registro Diario de Actividades

- **2026-11-05:** Creación del borrador inicial de planificación.
- **2026-11-08:** Consolidación de aprendizajes tras el cierre del Sprint 01 con 18/18 pts en `dev`. Fusión de identidad de marca Venom 90s.
- **2026-11-10:** Aprobación oficial del plan de ejecución y distribución del Sprint 02 con 26 puntos comprometidos. Creación de la rama `docs/sprint-02-execution-plan-and-team-division` y apertura de PR hacia `dev`.
- **2026-11-11:** Completada **US-09** (8 pts — Marcelo): `LinksApiClient` HTTP para operaciones de enlaces (`ms-profile`), reordenamiento nativo drag-and-drop accesible en `LinkItemCardComponent` y `DashboardHomeContainerComponent`, ruta protegida `/dashboard/links`, servicio `AnalyticsBeaconService` no bloqueante (`sendBeacon` + fallback `202 Accepted`) y metadatos OpenGraph/Twitter completos en `PublicProfilePageContainerComponent`. Suite de 652 tests en verde y build SSR limpio.
- **2026-11-11:** Completadas **US-07** (8 pts — Sebastián) y **US-08** (5 pts — Mario) y runner E2E integrado (T-02.10). Backend `ms-profile` implementa Composite GoF, CRUD completo de enlaces con anti-IDOR `(id, accountId)`, bloqueo pesimista `PESSIMISTIC_WRITE`, cuota de enlaces (`-1` para PRO e ilimitado, `5` para BASICO), redirección pública `/go/:linkId` emitiendo telemetría asíncrona, y endpoint público `/api/v1/public/profiles/:username`. Servicio `ms-analytics` implementado en NestJS + PostgreSQL con ingesta no bloqueante `202 Accepted` de visitas/clics y rollups diarios CQRS O(1). Conexión en Docker Compose y runner E2E con 19 pasos verificados. Sprint 02 completado con **26/26 puntos Done**.
- **2026-11-11 (Auditoría Post-Implementación y Quality Gates):** Resolución integral de todos los hallazgos Must-Fix y Should-Fix de la auditoría técnica (`ponytail-review` y `AGENTS.md` §6):
  - Runner E2E (`verify-sprint-02-e2e.mjs`): Resuelto envío de token de autenticación (`authed(ctx)`) y captura manual de redirección HTTP 302 (`{ redirect: 'manual' }`) para el endpoint `/go/:linkId`.
  - Anti-IDOR Cross-Profile en `ms-profile`: Verificación obligatoria de pertenencia `link.profileId().equals(profile.id())` en `DeleteLinkUseCase`, `UpdateLinkUseCase`, `ToggleLinkActivationUseCase` y `ReorderLinksUseCase`.
  - Outbox Relay y JSONB en `ms-profile`: Implementado `OutboxRelayScheduler` con publicación a `symbiolink.events.topic` y sobre AMQP normalizado. Mapeo PostgreSQL JSONB con `@JdbcTypeCode(SqlTypes.JSON)` en entidades JPA.
  - Sincronización de cuotas: `SyncEntitlementsUseCase` y `EntitlementsChangedEvent` con soporte de sobre AMQP y payload plano, bloqueo pesimista `PESSIMISTIC_WRITE` y control de idempotencia con `inbox_events`.
  - Excepciones RFC 9457: `InvalidLinkException` y `InvalidBlockException` mapeadas a HTTP 422 (`ERR_VALIDATION_422`), e IDs malformados en `GoLinkController` capturados como HTTP 404 (`ERR_LINK_NOT_FOUND_404`).
  - Resiliencia en `ms-analytics`: Configuración de argumentos DLX (`symbiolink.events.dlx`) en colas RabbitMQ, eliminación de bloques catch vacíos, sanitización de credenciales y tests de idempotencia en `AmqpConsumerService`.
  - Clean Code Regla 00: Modularización de métodos <= 20 líneas y empaquetamiento de parámetros en `UpdateProfileDetailsCommand`, `OutboxRecord` y `ProfileCustomizationSnapshot`.
  - Verificación F.I.R.S.T.: Cobertura con tests unitarios e integración pasando al 100% (81/81 tests en `ms-profile`, 9/9 en `ms-analytics`, 98/98 en `api-gateway`, 53/53 en `infra/scripts`).
- **2026-11-13 (Corrección Pre-Merge PR Sprint 02):** Resolución quirúrgica TDD de los hallazgos del review del PR sobre `feat/sprint-02-profile-analytics-e2e`:
  - `ms-analytics` (`5364929`, `fd3cdb1`, `51c7885`): Anti-IDOR estricto en `assertProfileOwnership` (`403 ERR_PROFILE_ACCESS_DENIED_403` si no existe fila en `analytics_cqrs.account_profile_mappings`); transacción unificada `withTransaction(pool, fn)` compartida entre `inbox_events` y escritura de negocio; verificación `checkQueue` (sin `assertQueue`), backoff exponencial de reconexión y endpoint `GET /health` con estado del consumidor (`200 ok` / `503 degraded`); TLS estricto (`rejectUnauthorized: true`, `DB_SSL_CA_PATH`) y paso explícito de env vars en `docker-compose.yml`.
  - `api-gateway` (`be1c2ce`): Rate limit estricto en `POST /api/v1/analytics/visits` por tupla `visits:${ip}:${profileId}` (`THROTTLE_VISITS_LIMIT=10`, `THROTTLE_VISITS_TTL=60`) preservando `req.rawBody` en middleware acotado a esa ruta.
  - `ms-profile` (`c23fdf7`, `0a0627b`, `03dd757`): Exigencia de perfil `ACTIVE` en `ResolveGoLinkUseCase` (404 sin evento en outbox si inactivo); serialización JSON vía `ObjectMapper` (`OutboxEventRecorder`); lote `FOR UPDATE SKIP LOCKED` acotado con `max-attempts`, `publisher-confirm-type=correlated`, `publisher-returns=true` y `template.mandatory=true` en `OutboxRelayScheduler`; `nextSortOrder` por `max(sortOrder) + 1`; diferenciación `403` (ID extranjero) vs `422` (orden incompleto/duplicado) en `ReorderLinksUseCase`; validación de `host` obligatorio en `LinkUrl`; limpieza de constructores duplicados, `GlobalExceptionHandler` y separación de `ProfileLinkController` / `ProfileLinkLifecycleController`.
  - **Deuda técnica documentada (sin implementar en este PR por alcance):**
    - *Ítem 4 (`unique_visitors` en `daily_profile_rollups`):* Se eliminó la escritura engañosa por evento en `persistVisitAndRollup` porque incrementaba el contador en cada recarga igual que `total_visits`; queda pendiente el conteo real de visitantes únicos (p. ej. HyperLogLog o deduplicación diaria por IP/User-Agent anonimizado en tabla auxiliar).
    - *Ítem 5 (desacoplamiento asíncrono por cola `analytics.visits.queue`):* En este PR quedó cubierto el rate limiting por IP+`profileId` en `api-gateway`; la publicación directa a `analytics.visits.queue` desde el productor y su consumo asíncrono en `ms-analytics` queda registrada como deuda (`// shortcut:` en `AnalyticsService.recordVisit`).
  - Verificación tras correcciones: `ms-profile` 95/95 tests (`mvnw clean test` + Testcontainers), `ms-analytics` 20/20 + lint 0 warnings + build ok, `api-gateway` 101/101 + lint 0 warnings + build ok, `infra/scripts` 53/53, `check-infra-guardrails.mjs` 11/11.
- **2026-11-13 (Cierre Técnico Bloques 1–3 y Notas Operativas PR #46):**
  - **E2E, Dockerfiles y Analytics:** Provisionado `symbiolink_analytics_db` en `infra/docker/e2e/init-databases.sh`, migrado `apps/symbiolink-ms-analytics/Dockerfile` a Yarn 4 (`node:24-alpine` + `.yarnrc.yml`), agregado `ProblemDetailsFilter` global RFC 9457 en `ms-analytics`, cierre determinista de canales/conexiones AMQP en fallo de arranque, validación strict UUID y longitudes máximas (`referrer <= 512`, `username <= 64`) con `422 ERR_VALIDATION_422`, y mapeo `400`/`413` en `api-gateway` + key de rate limit `visits:${clientIp}`.
  - **`ms-profile` (Subtitles, Anti-IDOR Blocks, AMQP e Higiene):** Persistido `subtitle VARCHAR(160) NULL` en `profile_core.links`, normalizado en `ProfileLink` y expuesto en `LinkView`; blindado `parentBlockId` en `CreateContentBlockUseCase` (`403` si bloque ajeno/inexistente, `422` si padre no `CONTAINER`, tipo inválido o JSON no-objeto) retornando `201 Created` + `BlockResponse` + header `Location`; validado `ReorderLinksRequest` (`@NotEmpty`) con `422`; eliminado fallback aleatorio de `eventId` en `EntitlementsChangedEvent` y enrutamiento a DLQ vía `AmqpRejectAndDontRequeueException`; guardia null-safe en `OutboxRelayScheduler` y limpieza de FQCNs en `ProfileController` con `UuidPathParser`.
  - > [!IMPORTANT]
    > **Notas Operativas de Migración, Backfill y Merge (PR #46):**
    > 1. **DDL `02_symbiolink_profile_db.sql` (`subtitle` y `ck_entitlements_max_links`):** resuelto el 2026-11-13. El archivo incluye `ALTER TABLE ... ADD COLUMN IF NOT EXISTS subtitle` y el reemplazo idempotente del `CHECK`, así que `yarn --cwd infra/scripts db:apply` actualiza las bases ya creadas. **Aplicado en Neon el 2026-11-13** solo el DDL de perfiles (`subtitle varchar(160)` presente, `CHECK` que admite `-1`, permisos de `profile_app_user` intactos); no se ejecutó `db:apply` completo para no reasignar contraseñas de rol. Verificado en un Postgres 16 desechable: base con el DDL anterior, DDL nuevo aplicado dos veces sin error, `subtitle` presente y `CHECK` que admite `-1`.
    > 2. **Backfill de `analytics_cqrs.account_profile_mappings`:** resuelto el 2026-11-13 con `yarn --cwd infra/scripts db:backfill-analytics-mappings [--dry-run]`. Completa los perfiles `ACTIVE` con username que no tienen fila (idempotente, `ON CONFLICT DO NOTHING`, no imprime credenciales). Requiere `PROFILE_DATABASE_URL` y `ANALYTICS_DATABASE_URL` en `.env`. **Ejecutado en Neon el 2026-11-13** (3 perfiles ACTIVE, 3 mapeos creados, segunda pasada sin cambios). Verificado en el Postgres desechable: 3 perfiles, 2 mapeos creados, segunda pasada sin cambios; 3 tests en `analytics-mappings-backfill.test.mjs`.
    > 3. **Rebase pendiente de PR #47 (`docs/sprint-03-planning`):** Tras integrar el PR #46 en `dev`, rebasar el PR #47 para evitar conflictos sobre `MOC-SymbioLink.md` y las notas de sprint.
  - **Cierre de review (`@mario-pereyra`, 2026-11-13):** Preservado `subtitle` existente cuando se omite en `PATCH` parcial (`UpdateLinkUseCase`) manteniendo limpieza explícita (`""` -> `NULL`), y aceptado `null` explícito en `referrer`/`username` en `POST /api/v1/analytics/visits` (`AnalyticsService`). Gate local completo verificado en verde tras el último cambio: `check-infra-guardrails` **11/11**, `infra/scripts` **56/56**, `ms-profile` **111/111**, `ms-analytics` **31/31** (lint 0 warnings, build OK), `api-gateway` **103/103** (lint 0 warnings, build OK), E2E Sprint 01 **10/10** (DLQ en 0) y E2E Sprint 02 `--strict-pending` **19/19**.

## 🔍 Review
- **Incremento:** Entregado y verificado al 100% (26/26 puntos `done`: **US-06**, **US-07**, **US-08** y **US-09**). Flujo E2E completo de 19 pasos en `verify-sprint-02-e2e.mjs` cubriendo subida WebP deduplicada en MinIO (`ms-media`), gestión de enlaces con patrón Composite, bloqueo pesimista `PESSIMISTIC_WRITE` y anti-IDOR cross-profile (`ms-profile`), fachada pública SSR `/:username` con OpenGraph/JSON-LD y editor CSR `/dashboard/links` (`web-client`), redirección `/go/:linkId` (302 Found) con Outbox Relay hacia RabbitMQ, e ingesta `202 Accepted` con rollups diarios CQRS O(1) e Inbox idempotente (`ms-analytics`). La persistencia de la visita es síncrona dentro de la petición: ver DT-01 en [[Product-Backlog]].
- **Feedback:** Auditoría técnica (`ponytail-review` + `AGENTS.md` §6 Quality Gates) aprobada tras resolver la propagación de JWT y `redirect: 'manual'` en el arnés E2E, validación anti-IDOR cross-profile en enlaces, `OutboxRelayScheduler` en `ms-profile`, argumentos DLX e idempotencia Inbox en `ms-analytics`, y mapeo RFC 9457 (`422` y `404`).
- **Cambios propuestos al backlog:** Con las 9 historias del MVP Walking Skeleton (`US-01` a `US-09`) en estado `done`, el siguiente foco pasa a **Fase 4 Avanzada / Pagos (`ms-payment`)** y **Fase 6 (Administración, Moderación y Programación Temporal de Enlaces)**.

## 🔁 Retrospectiva
- **Funcionó:** La ejecución por fases guiada por `subagent-driven-development` + auditoría cruzada con `ponytail-review` y `verification-before-completion` detectó y corrigió temprano brechas de seguridad (anti-IDOR cross-profile en enlaces) y de integración asíncrona (Outbox Relay y argumentos DLX en colas AMQP) antes de abrir PR a `dev`.
- **Dolió:** Asumir en la primera pasada que el consumidor AMQP podía declarar colas sin los mismos argumentos `x-dead-letter-exchange` predefinidos en `infra/rabbitmq/definitions.json`, y omitir el scheduler de Outbox en `ms-profile`.
- **Acciones (máx. 3, con responsable):** (1) Verificar siempre la paridad de argumentos de cola contra `infra/rabbitmq/definitions.json` en todo nuevo consumidor AMQP (**Mario**); (2) Exigir test unitario explícito de intento de acceso cross-profile/cross-account en cada nuevo caso de uso que reciba IDs anidados (**Sebastián**); (3) Mantener la validación de `verify-sprint-02-e2e.mjs` como gate de regresión para los siguientes sprints (**Laura**).

---

## 🔗 Navegación
- [[Product-Backlog]] · [[MOC-SymbioLink]] · [[Sprint-01-identidad-planes-diseno-componentes]] · [[Fase-2-Personalizacion-Perfil-y-Bloques]] · [[Fase-3-Gestion-de-Enlaces-y-Programacion]] · [[Fase-5-Visita-Publica-SSR-y-Analiticas]] · [[Sprints.base]]
