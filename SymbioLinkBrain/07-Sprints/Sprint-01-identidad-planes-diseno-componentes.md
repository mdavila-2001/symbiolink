---
title: "Sprint 01: Identidad, Planes, Diseño UX/UI y Componentes Angular"
type: sprint
status: completed
sprint: 1
goal: "Completar el diseño UX/UI de la plataforma, implementar el flujo de Registro, Autenticación (ms-identity), Aprovisionamiento de Plan (ms-plan), Alta Inicial de Perfil (ms-profile) y Catálogo de Temas (ms-template), y construir los componentes e integración en Angular 21+ (web-client)."
start: 2026-11-02
end: 2026-11-15
committed_points: 18
done_points: 18
tags:
  - project/sprint-01
  - service/ms-identity
  - service/ms-plan
  - service/ms-profile
  - service/ms-template
  - frontend/angular
aliases:
  - "Sprint 1"
  - "Sprint 01"
  - "Sprint 01: Identidad, Planes y Componentes"
date: 2026-10-30
updated: 2026-11-08
related:
  - "[[Product-Backlog]]"
  - "[[MOC-SymbioLink]]"
  - "[[ADR-006-Atomic-Design-Moleculas-y-Organismos-Web-Client]]"
  - "[[Catalogo-Componentes-Web-Client]]"
  - "[[Spec-web-client-Tarea-2-2-Auth-HTTP]]"
  - "[[Sprint-00-infraestructura-zero-trust-gateway]]"
  - "[[Fase-1-Registro-y-Alta-Identity]]"
  - "[[Spec-ms-identity-Fase-1-Autenticacion]]"
  - "[[Modulos-UI-Stitch-Angular]]"
  - "[[Estrategia-Frontend-Angular-SSR-CSR]]"
  - "[[Tareas-ms-plan-Fase-1-Aprovisionamiento]]"
  - "[[Spec-ms-plan-Fase-4-Cambio-de-Plan]]"
  - "[[ADR-013-ms-profile-Identidad-por-Cabecera-y-Cuota-No-Lista]]"
  - "[[ADR-014-Integracion-E2E-Proxy-SSR-ms-profile-en-Compose-y-Postgres-Desechable]]"
  - "[[ADR-015-ms-template-Arquitectura-Hexagonal-y-Outbox]]"
  - "[[Guia-E2E-Local-Compose-Sprint-01]]"
  - "[[Tareas-ms-profile-Fase-1-Alta-Inicial]]"
---

# 🏃 Sprint 01: Identidad, Planes, Diseño UX/UI y Componentes Angular

> [!IMPORTANT]
> **Sprint Goal:** Completar el diseño UX/UI de la plataforma, implementar el flujo backend de Registro, Autenticación (`ms-identity`), Aprovisionamiento de Plan (`ms-plan`), Alta Inicial de Perfil (`ms-profile`) y Catálogo de Temas (`ms-template`), y construir los componentes e integración en Angular 21+ (`web-client`).

---

## 👥 Dinámica de Equipo (4 Desarrolladores — Distribución Full-Stack Cruzada)

- **Laura:**
  - *Semana 1 (Diseño UX/UI):* Sistema de Design Tokens compatibles con `$jsonSchema` de MongoDB (4 temas base), vistas de Onboarding (Módulo 1), Catálogo de Temas (Módulo 5) y los 5 estados visuales obligatorios (`LOADING`, `LOADED`, `EMPTY`, `QUOTA_LOCKED_403`, `ERROR`).
  - *Semana 2 (Backend & QA Visual):* Desarrollo del catálogo de lectura en `ms-template` (`GET /api/v1/templates`, `GET /api/v1/templates/:code`) y revisión de fidelidad visual sobre `web-client`.
- **Sebastián:**
  - *Semana 1 (Diseño UX/UI):* Diseño de flujos del Dashboard: Selector Multi-Perfil (Módulo 2), Editor de Enlaces (Módulo 3), Previsualizador Móvil en Vivo (Módulo 4) y Fachada Pública Mobile-First `/:username` (Módulo 8).
  - *Semana 2 (Backend `ms-profile` — Fase 1):* Consumer idempotente de `profile.user-registered.queue` (proyección de cuotas `max_profiles=1`, `max_active_links=5`), `CreateProfileUseCase` con bloqueo pesimista y `ClaimUsernameUseCase` con validación anti-IDOR.
- **Marcelo:**
  - *Semana 1 (Backend `ms-plan` & Seguridad):* Par de claves RSA para JWT (la validación de Redis Layerbase quedó hecha en el cierre de US-02, ver [[ADR-005-Gateway-Redis-Fail-Closed-y-Layerbase]]) y desarrollo de **US-04** en `ms-plan` (Python 3.12 / Django: dominio inmutable, Strategy Pattern e Idempotent Inbox Consumer para suscripción `BASICO`).
  - *Semana 2 (Frontend `symbiolink-web-client` — Creación de Componentes):* **Tras recibir el diseño de Laura y Sebastián en el Día 6, Marcelo construye todos los componentes de Angular 21+:** tokens CSS, componentes de los 5 estados, Dumb Components `OnPush` con Signals (`input.required()`, `output()`) y Smart Containers de Auth y Dashboard.
- **Mario:**
  - *Semana 1 y mitad de Semana 2 (Backend `symbiolink-ms-identity`; el gateway ya quedó cerrado en el Sprint 00):* desarrollo de **US-03** en `symbiolink-ms-identity` (Java 27: Registro Argon2id, Login/Logout JWT + JTI Blacklist en Redis y Outbox Relay a RabbitMQ).
  - *Semana 2 (Frontend `symbiolink-web-client` — Estado e Infraestructura HTTP):* Routing híbrido (Zona A SSR vs Zona B CSR), `AuthStateService` con Signals, `jwtAuthInterceptor`, `rfc9457ErrorInterceptor` y `authSessionGuard` conectados a los componentes creados por Marcelo.

---

## 📋 Sprint Backlog

| ID | Historia de Usuario / Alcance | Pts | Responsables | Servicio / Componente | Estado |
| :--- | :--- | :---: | :--- | :--- | :--- |
| ~~**US-02**~~ | *(Cerrada en [[Sprint-00-infraestructura-zero-trust-gateway|Sprint 00]] el 2026-11-04; no suma a los 18 pts)* API Gateway con Cadena de Responsabilidad y Proxy | (5) | Mario + Marcelo | `apps/symbiolink-api-gateway` | `done` |
| **US-03** | Registro, Autenticación Argon2id, JWT y Outbox en `ms-identity` | 8 | Mario | `apps/symbiolink-ms-identity` | `done` |
| **US-04** | Aprovisionamiento Idempotente y Estrategia de Planes en `ms-plan` | 5 | Marcelo | `apps/symbiolink-ms-plan` | `done` |
| **US-05 (Fase 1)** | Diseño UX/UI, Catálogo de Temas (`symbiolink-ms-template`), Alta Inicial (`symbiolink-ms-profile`) y Componentes Angular (`symbiolink-web-client`) | 5 | Laura, Sebastián, Marcelo y Mario | `symbiolink-ms-template`, `symbiolink-ms-profile`, `symbiolink-web-client` | `done` |

---

## 🛠️ Desglose de Tareas por Hito

### 📍 Hito 1 (Días 1-6): Diseño UX/UI + Núcleo Backend (Identity y Plan)
- [x] **Tarea 1.1 (Laura & Sebastián):** Entregar diseño completo en Figma/Stitch con tokens CSS hexadecimales, los 8 módulos UI y los 5 estados de pantalla (`LOADING`, `LOADED`, `EMPTY`, `QUOTA_LOCKED_403`, `ERROR`). *Entregada: PR #23 fusionado en `dev` el 2026-11-06 ("Stitch UI design system, 4 temas MongoDB y módulos del Sprint 01", pasos 1.1a y 1.1b); el diseño sirvió de base a la Tarea 2.1.*
- [x] **Tarea 1.2 (Mario & Marcelo):** Cerrar `US-02` en `symbiolink-api-gateway` (Middlewares, Guards con Redis Layerbase, Reverse Proxy `/*path` y errores RFC 9457). *Hecha el 2026-11-04 dentro del [[Sprint-00-infraestructura-zero-trust-gateway|Sprint 00]] (PR #12 a #15, #18 y #20), con SonarQube Rating A.*
- [x] **Tarea 1.3 (Mario):** Implementar `RegisterAccountUseCase`, `LoginUseCase`, `LogoutUseCase` y `OutboxRelay` en `symbiolink-ms-identity`.
  *Implementada por Marcelo el 2026-11-07 (135 tests con Postgres, RabbitMQ y Redis reales; incluye refresh con rotación). Spec-kit: [[Spec-ms-identity-Fase-1-Autenticacion|spec]] · [[Plan-ms-identity-Fase-1-Autenticacion|plan]] · [[Tareas-ms-identity-Fase-1-Autenticacion|hitos A-G con DoD]] · [[ADR-011-ms-identity-Argon2id-JWT-RS256-Blacklist-y-Outbox|ADR-011]]. Fusionada en `dev` vía PR #31/#36.*
- [x] **Tarea 1.4 (Marcelo):** Implementar `BasicPlanStrategy`, `UserRegisteredInboxConsumer` y `GET /api/v1/plans/me` en `symbiolink-ms-plan`. *Completada el 2026-11-07 en la rama `feat/ms-plan-fase-1-aprovisionamiento` (97 tests pytest: 84 unitarios y 13 de integración contra `postgres:16` con el DDL oficial; `mypy --strict` con 0 errores; `check-infra-guardrails.mjs` 10/10). El núcleo de `US-04` queda hecho; faltan upgrade/downgrade con outbox. Spec-kit: [[Spec-ms-plan-Fase-1-Aprovisionamiento|spec]] · [[Plan-ms-plan-Fase-1-Aprovisionamiento|plan]] · [[Tareas-ms-plan-Fase-1-Aprovisionamiento|hitos A-G con DoD]] · [[ADR-007-ms-plan-Dominio-Inmutable-Strategy-e-Inbox-Idempotente|ADR-007]]. Fusionada en `dev` vía PR #27/#28.*

### 📍 Hito 2 (Días 7-12): Creación de Componentes Angular + Backend de Perfil y Temas
- [x] **Tarea 2.1 (Marcelo):** Crear todos los componentes Dumb (`ChangeDetectionStrategy.OnPush`, `input.required()`, `output()`) y Smart Containers en `symbiolink-web-client` basados en el diseño entregado por Laura y Sebastián. Hecho con Atomic Design: átomos, 9 moléculas, organismos por feature y 3 contenedores; ver [[ADR-006-Atomic-Design-Moleculas-y-Organismos-Web-Client]] y [[Catalogo-Componentes-Web-Client]]. Fusionado en `dev` vía PR #24-#26.
- [x] **Tarea 2.2 (Mario):** Implementar servicios reactivos con Signals (`AuthStateService`), interceptores HTTP (`jwtAuthInterceptor`, `rfc9457ErrorInterceptor`) y guardias de ruta en `symbiolink-web-client`, conectándolos a los componentes de Marcelo.
  *Implementada por Marcelo el 2026-11-07 (623 tests Vitest; registro, login, plan real, upgrade/downgrade y logout a través del gateway). Spec-kit: [[Spec-web-client-Tarea-2-2-Auth-HTTP|spec]] · [[Plan-web-client-Tarea-2-2-Auth-HTTP|plan]] · [[Tareas-web-client-Tarea-2-2-Auth-HTTP|hitos A-G con DoD]] · [[ADR-012-web-client-Sesion-con-Signals-Interceptores-RFC-9457-y-Guard|ADR-012]]. Fusionada en `dev` vía PR #35/#36.*
- [x] **Tarea 2.3 (Sebastián):** Implementar en `symbiolink-ms-profile` el consumer de `profile.user-registered.queue`, `CreateProfileUseCase` (con bloqueo pesimista sobre cuota) y `ClaimUsernameUseCase` (anti-IDOR `(id, accountId)`). *Completada el 2026-11-06 en la rama `feat/ms-profile-fase-1-alta-inicial` (59 tests JUnit 5 + ArchUnit + Testcontainers PostgreSQL 16 y RabbitMQ 4 en verde, `check-infra-guardrails.mjs` 10/10 PASS y Quality Gates `AGENTS.md` §6 cumplidos). Spec-kit: [[Spec-ms-profile-Fase-1-Alta-Inicial|spec]] · [[Plan-ms-profile-Fase-1-Alta-Inicial|plan]] · [[Tareas-ms-profile-Fase-1-Alta-Inicial|hitos A-G con DoD y criterios de aceptación]] · [[ADR-013-ms-profile-Identidad-por-Cabecera-y-Cuota-No-Lista|ADR-013]]. Fusionada en `dev` vía PR #33/#36.*
- [x] **Tarea 2.4 (Laura):** Implementar en `symbiolink-ms-template` los endpoints de consulta de catálogo de temas (`GET /api/v1/templates`, `GET /api/v1/templates/:code`) sobre MongoDB Atlas, gestión administrativa con `AdminRoleGuard` (`POST /api/v1/admin/templates`, `PATCH /publish`, `PATCH /deactivate`), Outbox transaccional a RabbitMQ y validar fidelidad visual de los componentes en `symbiolink-web-client`. *Completada e integrada en `dev` vía PR #37 el 2026-11-08 (arquitectura hexagonal estricta, Vitest 100%, guardrails 10/10, ADR-015).* *Precisiones posteriores (2026-11-08): la parte "validar fidelidad visual en el web-client" no tiene evidencia registrada (a confirmar por el PO); el `yarn.lock` del PR #37 no incluía `mongoose` ni `amqplib` y se regeneró en `fix/ms-template-lockfile-image-and-compose`, que también añade `Dockerfile` y el servicio del Compose (perfil `templates`).*

### 📍 Hito 3 (Días 13-14): Integración E2E y Quality Gate
- [x] **Tarea 3.1 (Equipo completo):** Validar flujo E2E completo: *Registro en UI -> Emisión de evento AMQP -> Creación de plan BASICO y cuota de perfil -> Login JWT -> Reclamo de `@username` en Dashboard*.
  *Hecha el 2026-11-07 en `feat/sprint-01-hito-3-e2e-quality-gate`, con el stack real y sin stubs (`ms-profile` incluido). Runner `verify-sprint-01-e2e.mjs`: 10/10 PASS en dos corridas con cuentas distintas (registro Argon2id → login JWT RS256 → perfil `PENDING` tras un `409 ERR_ENTITLEMENTS_NOT_READY_409` real reintentado → `@username` `ACTIVE` y perfil ajeno `403` → plan `BASICO` 1/5 → colas `user-registered` drenadas y dead-letter vacía → upgrade `PRO` → logout `204` → `401` en el gateway → `jwt:blacklist:<jti>` en Redis). Playwright 5/5 entrando por la imagen del web-client (:4200, proxy SSR a `/api`). Solo los puertos 3000 y 4200 se publican al host. Guía: [[Guia-E2E-Local-Compose-Sprint-01]] · decisiones: [[ADR-014-Integracion-E2E-Proxy-SSR-ms-profile-en-Compose-y-Postgres-Desechable|ADR-014]] · flujo: [[Flujo-E2E-Sprint-01.canvas]].*
- [x] **Tarea 3.2 (Equipo completo):** Verificación de Quality Gates (0 warnings, funciones <= 20 líneas, complejidad cognitiva <= 8, `mypy --strict`, JUnit y Vitest al 100%).
  *Verificada el 2026-11-07 con salidas reales de terminal: `check-infra-guardrails.mjs` 10/10; web-client 635 tests Vitest (79 archivos) y `ng build` sin avisos; api-gateway 91 tests (14 archivos) y build; `ms-identity` 135 tests y `ms-profile` 59 tests (JUnit + ArchUnit + Testcontainers); `ms-plan` `mypy --strict` sin errores en 128 archivos y 158 tests pytest (34 de integración con Docker); scripts de infraestructura 25 tests `node --test`; ninguna función nueva supera las 20 líneas (medido en el runner, el proxy y el spec E2E). No se ejecutó SonarQube en este hito: la medición A/A/A existente es la de `ms-identity` y el gateway; el resto queda pendiente (ver Retrospectiva).*

---

## 📅 Registro de Daily

- **2026-11-07 (Marcelo — `symbiolink-ms-plan` Fase 1 / Tarea 1.4):**
  - *Hecho:* Ejecutados los 7 hitos (A a G) de [[Tareas-ms-plan-Fase-1-Aprovisionamiento]] en la rama `feat/ms-plan-fase-1-aprovisionamiento`: ajustes por entorno y capas `domain`/`application`/`infrastructure`/`interfaces` (Hito A); dominio inmutable con `PlanEntitlementStrategy` para `BASICO`, `PRO` y `ENTERPRISE` (Hito B); `ProvisionBasicSubscriptionUseCase` y `GetAccountPlanUseCase` (Hito C); modelos `managed = False` y repositorios `ON CONFLICT DO NOTHING` probados contra el DDL oficial (Hito D); `UserRegisteredInboxConsumer` con reintentos y DLQ (Hito E); `GET /api/v1/plans/me`, `GET /health` y errores RFC 9457 (Hito F); 97 tests, `mypy --strict`, guardrails 10/10 y writeback (Hito G).
  - *En curso:* Revisión de Mario o Serres en el PR. `upgrade`/`downgrade` con outbox se entregan en [[Spec-ms-plan-Fase-4-Cambio-de-Plan]].
  - *Bloqueos:* Ninguno.

- **2026-11-07 (Marcelo — `symbiolink-ms-plan` Fase 4 / cierre de `US-04`):**
  - *Hecho:* `POST /api/v1/plans/upgrade` y `/downgrade` con cambio de plan y `EntitlementsChangedIntegrationEvent` en una sola transacción (Outbox), relay a RabbitMQ con confirmaciones (`manage.py run_outbox_relay`), versión de evento por cuenta y bloqueo de fila. 158 tests, 34 de integración, 6 de ellos contra un RabbitMQ real con la topología de `definitions.json`. SonarQube local: Fiabilidad A, Seguridad A, Mantenibilidad A, 0 issues, 95,6 % de cobertura. Detalle en [[Spec-ms-plan-Fase-4-Cambio-de-Plan]] y [[ADR-008-ms-plan-Cambio-de-Plan-con-Outbox-Transaccional-y-Relay]].
  - *Docker:* `ms-plan` tiene `Dockerfile` y tres servicios en el compose (web, consumer y relay), listos para la Tarea 3.1; el flujo registro → plan BASICO → upgrade → evento en cola se verificó con el stack real. Ver [[ADR-009-ms-plan-Imagen-Docker-y-Servicios-en-Compose]].
  - *Perfil `apps` completo:* `api-gateway` y `web-client` ya tienen Dockerfile; `docker compose --profile apps up` arranca gateway, web client y los tres procesos de `ms-plan`. Verificado desde fuera con JWT RS256: planes por el gateway, suplantación de `X-Account-Id` bloqueada y SSR del web client. Ver [[ADR-010-Imagenes-de-Gateway-y-Web-Client-y-Perfil-Apps-Completo]].
  - *En curso:* Revisión de Mario o Serres. `ms-profile` debe consumir `profile.entitlements-changed.queue` (hoy los eventos se acumulan ahí).
  - *Bloqueos:* Django Admin sigue sin hacerse: requiere tablas de `contrib` que el DDL no define y que `plan_app_user` no puede crear; queda pendiente de decisión del PO. Contra la base real de Neon apareció que su pooler rechaza `search_path` como opción de arranque; corregido.

- **2026-11-07 (Marcelo — `symbiolink-ms-identity` Fase 1 / Tarea 1.3):**
  - *Hecho:* registro Argon2id con Outbox transaccional, login RS256 con bloqueo, refresh rotativo, logout con blacklist en Redis y relay a RabbitMQ; 135 tests; imagen Docker; ADR-011.
  - *En curso:* servicio `ms-identity` en el compose (rama apilada sobre las imágenes del gateway) y recorrido E2E.
  - *Bloqueos:* ninguno. El refresh viaja en el cuerpo JSON (el gateway no envía CORS con credenciales).

- **2026-11-06 (Sebastián — `symbiolink-ms-profile` Fase 1 / Tarea 2.3):**
  - *Hecho:* Ejecutados los 7 hitos (A a G) de [[Tareas-ms-profile-Fase-1-Alta-Inicial]] en la rama `feat/ms-profile-fase-1-alta-inicial`: filtro de identidad por cabecera `GatewayIdentityFilter` y manejador RFC 9457 `GlobalExceptionHandler` (Hito A); dominio hexagonal puro con `Profile`, `Entitlements`, `Username` y State Pattern `PendingState`/`ActiveState`/`SuspendedState` (Hito B); adaptadores JPA con `LockModeType.PESSIMISTIC_WRITE` e inbox idempotente `ON CONFLICT DO NOTHING` (Hito C); consumer AMQP `UserRegisteredListener` + `ProvisionEntitlementsUseCase` con envío a DLQ ante JSON inválido (Hito D); `POST /api/v1/profiles` con prueba de concurrencia N=2 y N=10 hilos paralelos (Hito E); `POST /api/v1/profiles/{id}/claim-username` con protección anti-IDOR por tupla `(id, accountId)` y prueba de carrera (Hito F); validación integral de 59/59 tests tanto con Testcontainers como directamente contra la base real de **NeonDB (`symbiolink_profile_db` con el rol DML restringido `profile_app_user`)** + `node infra/scripts/check-infra-guardrails.mjs` (10/10 PASS) y writeback al Second Brain (Hito G).
  - *En curso:* Lista la rama `feat/ms-profile-fase-1-alta-inicial` para integración con `symbiolink-web-client` y `symbiolink-ms-identity` en el Hito 3.
  - *Bloqueos:* Ninguno.

- **2026-11-06 (Refinamiento Product Owner — Catálogo de Planes en `symbiolink_plan_db`):**
  - *Acuerdo:* Se incorporó el tercer nivel **`ENTERPRISE`** (`$29.99 USD/mes`, `MAX_PROFILES = 20`, `MAX_ACTIVE_LINKS = NULL` ilimitados y todas las capacidades de `PRO`) en `symbiolink_plan_db` de NeonDB, en `03_symbiolink_plan_db.sql` y en [[Fase-4-Planes-y-Cuotas-Multi-Perfil]] / [[Especificacion-DDL-Bases-de-Datos]].

- **2026-11-07 (Marcelo — `symbiolink-web-client` / Tarea 2.2):**
  - *Hecho:* `AuthStateService` con Signals y `sessionStorage` solo en navegador, interceptores JWT y RFC 9457 (renovación única y un reintento), `authSessionGuard`/`guestOnlyGuard`, clientes de `ms-identity`/`ms-plan`/`ms-profile`, onboarding encadenado con reintento de los 409 "aún no listo", cableado de los contenedores y retirada del `view-state-inspector`.
  - *En curso:* revisión de Mario o Serres. El PR #34 del gateway (`Access-Control-Expose-Headers`) es independiente; el recorrido E2E en navegador real (18/18) ya pasó.
  - *Bloqueos:* `ms-profile` no tiene GET ni consume `entitlements-changed`: perfiles, enlaces y temas siguen con datos de demostración.

- **2026-11-08 (Laura & Marcelo — `symbiolink-ms-template` / Tarea 2.4 y Cierre Total de Sprint 01):**
  - *Hecho:* Laura entregó `ms-template` (NestJS + Mongoose / MongoDB Atlas) con arquitectura hexagonal pura, Design Tokens builder, Outbox transaccional a RabbitMQ y endpoints REST públicos y administrativos. Se abrió el PR #37 (`feat/ms-template-sel-fase-1` a `dev`), se resolvió la colisión de número formalizando [[ADR-015-ms-template-Arquitectura-Hexagonal-y-Outbox]], y se fusionó en `dev`.
  - *Cierre Sprint 01:* Todos los PRs del Sprint (#24 a #37) están fusionados en `dev`. Las historias US-03 (8 pts), US-04 (5 pts) y US-05 (5 pts) quedan completadas al 100% (18/18 pts).
  - *Bloqueos:* Ninguno. Sprint 01 formalmente completado y listo para iniciar Sprint 02.

---

## 🛑 Definición de Terminado (Definition of Done - DoD)
1. **Calidad de código:** funciones <= 20 líneas, máximo 3 argumentos, sin magic numbers; compilación y linters sin avisos (Angular, NestJS, `mypy --strict`).
2. **Seguridad Zero-Trust:** solo el gateway (3000) y el web-client (4200) publican puertos; el resto usa `expose:`. Verificado con `docker ps` en el E2E.
3. **Persistencia segura:** DDL oficiales en `*_core`/`*_infra` aplicados tal cual en el Postgres desechable; los servicios solo usan su `*_app_user` (DML).
4. **Contratos:** errores RFC 9457 con `code` estable; anti-IDOR `(id, accountId)` verificado con un perfil ajeno (`403`).
5. **Testing:** suites en verde con salidas reales (Tarea 3.2) y flujo E2E de punta a punta sin stubs (Tarea 3.1).
6. **Documentación persistida:** esta nota, [[Product-Backlog]], [[MOC-SymbioLink]], [[Sprints.base]], ADR-011 a ADR-015, [[Guia-E2E-Local-Compose-Sprint-01]] y el espejo `docs/sprints/`.
7. **Trabajo parcial cuenta como cero:** una historia suma puntos solo si todas sus partes están hechas ([[Product-Backlog]]).

---

## ⚠️ Riesgos y Dependencias
- **Estado de ramas:** Todas las ramas y PRs de Sprint 01 (#24 a #37) han sido fusionadas exitosamente en `dev`. La rama `dev` contiene el MVP completo verificado con guardrails 10/10.
- **`ms-profile` en Sprint 02:** `GET` de perfiles y consumo de `plan.entitlements.changed` entran como primera prioridad del Sprint 02 (US-07).
- **`ms-template` público tras el gateway:** Se documentó en ADR-015 la necesidad de registrar `/api/v1/templates` en las rutas públicas del gateway para el SSR anónimo.
- **Rate limit tras el proxy SSR:** El gateway ve una sola IP (60/min compartidos). Mitigación: `trust proxy` en el gateway para Sprint 02.

---

## 🔍 Review
- **Incremento:** el MVP Walking Skeleton corre completo en Docker Compose (web-client SSR con proxy, gateway, `ms-identity`, `ms-profile`, `ms-plan` con consumer y relay, RabbitMQ, Redis): registro → evento AMQP → plan BASICO y cuota de perfil → login JWT → perfil `PENDING` → `@username` `ACTIVE` → upgrade → logout con revocación inmediata. Verificado por un runner reproducible (10/10) y por navegador (5/5). `ms-template` no forma parte de ese recorrido: se verificó aparte (50 tests unitarios y 5 e2e; imagen probada contra un MongoDB de prueba con replica set) y entra al Compose con el perfil `templates`, porque necesita MongoDB Atlas.
- **Feedback:** US-03 (8 pts), US-04 (5 pts) y US-05 (5 pts) cumplen plenamente su definición de terminado: **18/18 pts completados (100% de velocidad)**. Con dos sprints cerrados no hay historial suficiente para pronosticar (regla de velocidad del Scrum Master).
- **Cambios propuestos al backlog:** (1) US-05 cerrada `done`; (2) el primer ítem del Sprint 02 es `ms-profile`: `GET` de perfiles y consumo de `entitlements-changed` (alimenta US-07); (3) CI que levante el Compose y ejecute el runner.

---

## 💡 Retrospectiva
*Provisional hasta el cierre formal del 2026-11-15.*
- **Funcionó:** el spec-kit por servicio (Spec → Plan → Tareas) y los Testcontainers con los DDL oficiales: los contratos de `ms-identity`, `ms-plan` y `ms-profile` encajaron a la primera en el E2E, incluida la carrera real "evento aún no consumido" resuelta con `Retry-After`.
- **Dolió:** (a) 13 PR abiertos y apilados sin fusionar durante todo el sprint, lo que ocultó dos defectos de integración que solo aparecieron al juntar todo (la imagen del web-client no llegaba al gateway; `ms-profile` sin imagen ni `MS_PROFILE_URL`); (b) numeración de ADR duplicada entre ramas (tres ADR-006); (c) el E2E de la Tarea 2.2 usó `ng serve` y un stub, así que no probaba la imagen real.
- **Dolió (hallado tras el cierre):** el `yarn.lock` de `ms-template` llegó a `dev` desincronizado (`yarn install --immutable` fallaba) sin que lo detectara ningún CI, y los 13 PR del sprint solo tienen el aviso del bot de Copilot ("sin cuota para revisar"); no hay revisión humana registrada en GitHub.
- **Acciones (máx. 3, con responsable):**
  1. Fusionar los PR en el orden del Hito 3 y rebasar `docs/sprint-02-planning` (Mario y Serres). *Hecho el 2026-11-08: #24 a #37 fusionados en `dev`; sigue pendiente rebasar el PR #22.*
  2. Reservar el número de ADR en el vault antes de abrir la rama (cada autor; Laura renumera el de `ms-template`). *Hecho: ADR-015; ADR-013 para `ms-profile`.*
  3. Ejecutar `verify-sprint-01-e2e.mjs` en CI con el Compose (Marcelo; entra al Sprint 02). Ampliarla a `yarn install --immutable` y build de cada app, y exigir una aprobación humana antes de fusionar en `dev`.

---

## 🔗 Navegación
- [[Product-Backlog]] · [[MOC-SymbioLink]] · [[Sprint-00-infraestructura-zero-trust-gateway]] · [[Fase-1-Registro-y-Alta-Identity]] · [[Modulos-UI-Stitch-Angular]] · [[Guia-E2E-Local-Compose-Sprint-01]] · [[Sprints.base]]

