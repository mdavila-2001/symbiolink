---
title: "Sprint 01: Identidad, Planes, Diseño UX/UI y Componentes Angular"
type: sprint
status: active
sprint: 1
goal: "Completar el diseño UX/UI de la plataforma, implementar el flujo de Registro, Autenticación (ms-identity), Aprovisionamiento de Plan (ms-plan), Alta Inicial de Perfil (ms-profile) y Catálogo de Temas (ms-template), y construir los componentes e integración en Angular 21+ (web-client)."
start: 2026-11-02
end: 2026-11-15
committed_points: 18
done_points: 0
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
updated: 2026-11-07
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
| **US-03** | Registro, Autenticación Argon2id, JWT y Outbox en `ms-identity` | 8 | Mario | `apps/symbiolink-ms-identity` | `planned` |
| **US-04** | Aprovisionamiento Idempotente y Estrategia de Planes en `ms-plan` | 5 | Marcelo | `apps/symbiolink-ms-plan` | `planned` |
| **US-05 (Fase 1)** | Diseño UX/UI, Catálogo de Temas (`symbiolink-ms-template`), Alta Inicial (`symbiolink-ms-profile`) y Componentes Angular (`symbiolink-web-client`) | 5 | Laura, Sebastián, Marcelo y Mario | `symbiolink-ms-template`, `symbiolink-ms-profile`, `symbiolink-web-client` | `planned` |

---

## 🛠️ Desglose de Tareas por Hito

### 📍 Hito 1 (Días 1-6): Diseño UX/UI + Núcleo Backend (Identity y Plan)
- [ ] **Tarea 1.1 (Laura & Sebastián):** Entregar diseño completo en Figma/Stitch con tokens CSS hexadecimales, los 8 módulos UI y los 5 estados de pantalla (`LOADING`, `LOADED`, `EMPTY`, `QUOTA_LOCKED_403`, `ERROR`).
- [x] **Tarea 1.2 (Mario & Marcelo):** Cerrar `US-02` en `symbiolink-api-gateway` (Middlewares, Guards con Redis Layerbase, Reverse Proxy `/*path` y errores RFC 9457). *Hecha el 2026-11-04 dentro del [[Sprint-00-infraestructura-zero-trust-gateway|Sprint 00]] (PR #12 a #15, #18 y #20), con SonarQube Rating A.*
- [x] **Tarea 1.3 (Mario):** Implementar `RegisterAccountUseCase`, `LoginUseCase`, `LogoutUseCase` y `OutboxRelay` en `symbiolink-ms-identity`.
  *Implementada por Marcelo el 2026-11-07 (135 tests con Postgres, RabbitMQ y Redis reales; incluye refresh con rotación). Spec-kit: [[Spec-ms-identity-Fase-1-Autenticacion|spec]] · [[Plan-ms-identity-Fase-1-Autenticacion|plan]] · [[Tareas-ms-identity-Fase-1-Autenticacion|hitos A-G con DoD]] · [[ADR-011-ms-identity-Argon2id-JWT-RS256-Blacklist-y-Outbox|ADR-011]]. Pendiente de revisión de Mario o Serres.*
- [x] **Tarea 1.4 (Marcelo):** Implementar `BasicPlanStrategy`, `UserRegisteredInboxConsumer` y `GET /api/v1/plans/me` en `symbiolink-ms-plan`. *Completada el 2026-11-07 en la rama `feat/ms-plan-fase-1-aprovisionamiento` (97 tests pytest: 84 unitarios y 13 de integración contra `postgres:16` con el DDL oficial; `mypy --strict` con 0 errores; `check-infra-guardrails.mjs` 10/10). El núcleo de `US-04` queda hecho; faltan upgrade/downgrade con outbox. Spec-kit: [[Spec-ms-plan-Fase-1-Aprovisionamiento|spec]] · [[Plan-ms-plan-Fase-1-Aprovisionamiento|plan]] · [[Tareas-ms-plan-Fase-1-Aprovisionamiento|hitos A-G con DoD]] · [[ADR-007-ms-plan-Dominio-Inmutable-Strategy-e-Inbox-Idempotente|ADR-007]].*

### 📍 Hito 2 (Días 7-12): Creación de Componentes Angular + Backend de Perfil y Temas
- [x] **Tarea 2.1 (Marcelo):** Crear todos los componentes Dumb (`ChangeDetectionStrategy.OnPush`, `input.required()`, `output()`) y Smart Containers en `symbiolink-web-client` basados en el diseño entregado por Laura y Sebastián. Hecho con Atomic Design: átomos, 9 moléculas, organismos por feature y 3 contenedores; ver [[ADR-006-Atomic-Design-Moleculas-y-Organismos-Web-Client]] y [[Catalogo-Componentes-Web-Client]].
- [x] **Tarea 2.2 (Mario):** Implementar servicios reactivos con Signals (`AuthStateService`), interceptores HTTP (`jwtAuthInterceptor`, `rfc9457ErrorInterceptor`) y guardias de ruta en `symbiolink-web-client`, conectándolos a los componentes de Marcelo.
  *Implementada por Marcelo el 2026-11-07 (623 tests Vitest; registro, login, plan real, upgrade/downgrade y logout a través del gateway). Spec-kit: [[Spec-web-client-Tarea-2-2-Auth-HTTP|spec]] · [[Plan-web-client-Tarea-2-2-Auth-HTTP|plan]] · [[Tareas-web-client-Tarea-2-2-Auth-HTTP|hitos A-G con DoD]] · [[ADR-012-web-client-Sesion-con-Signals-Interceptores-RFC-9457-y-Guard|ADR-012]]. Pendiente de revisión de Mario o Serres.*
- [x] **Tarea 2.3 (Sebastián):** Implementar en `symbiolink-ms-profile` el consumer de `profile.user-registered.queue`, `CreateProfileUseCase` (con bloqueo pesimista sobre cuota) y `ClaimUsernameUseCase` (anti-IDOR `(id, accountId)`). *Completada el 2026-11-06 en la rama `feat/ms-profile-fase-1-alta-inicial` (59 tests JUnit 5 + ArchUnit + Testcontainers PostgreSQL 16 y RabbitMQ 4 en verde, `check-infra-guardrails.mjs` 10/10 PASS y Quality Gates `AGENTS.md` §6 cumplidos). Spec-kit: [[Spec-ms-profile-Fase-1-Alta-Inicial|spec]] · [[Plan-ms-profile-Fase-1-Alta-Inicial|plan]] · [[Tareas-ms-profile-Fase-1-Alta-Inicial|hitos A-G con DoD y criterios de aceptación]] · [[ADR-013-ms-profile-Identidad-por-Cabecera-y-Cuota-No-Lista|ADR-013]].*
- [ ] **Tarea 2.4 (Laura):** Implementar en `symbiolink-ms-template` los endpoints de consulta de catálogo de temas (`GET /api/v1/templates`) sobre MongoDB Atlas y validar fidelidad visual de los componentes en `symbiolink-web-client`.

### 📍 Hito 3 (Días 13-14): Integración E2E y Quality Gate
- [ ] **Tarea 3.1 (Equipo completo):** Validar flujo E2E completo: *Registro en UI -> Emisión de evento AMQP -> Creación de plan BASICO y cuota de perfil -> Login JWT -> Reclamo de `@username` en Dashboard*.
- [ ] **Tarea 3.2 (Equipo completo):** Verificación de Quality Gates (0 warnings, funciones <= 20 líneas, complejidad cognitiva <= 8, `mypy --strict`, JUnit y Vitest al 100%).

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

---

## 🔗 Navegación
- [[Product-Backlog]] · [[MOC-SymbioLink]] · [[Sprint-00-infraestructura-zero-trust-gateway]] · [[Fase-1-Registro-y-Alta-Identity]] · [[Modulos-UI-Stitch-Angular]] · [[Sprints.base]]

