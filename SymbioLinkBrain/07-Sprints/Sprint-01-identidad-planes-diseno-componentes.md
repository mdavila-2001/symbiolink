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
updated: 2026-11-05
related:
  - "[[Catalogo-Eventos-AMQP-RabbitMQ]]"
  - "[[Product-Backlog]]"
  - "[[MOC-SymbioLink]]"
  - "[[Sprint-00-infraestructura-zero-trust-gateway]]"
  - "[[Fase-1-Registro-y-Alta-Identity]]"
  - "[[Modulos-UI-Stitch-Angular]]"
  - "[[Estrategia-Frontend-Angular-SSR-CSR]]"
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

> [!NOTE]
> La columna **Depende de** es una inferencia de facilitación a partir de las descripciones de las tareas y de [[Catalogo-Eventos-AMQP-RabbitMQ]], no un acuerdo del equipo (salvo el handoff del Día 6, que es compromiso del sprint). **Duro** = no se puede cerrar sin el bloqueador; **blando** = se puede avanzar con datos simulados, claves de desarrollo o mensajes de prueba, y solo la integración espera. Confirmar o corregir en el daily.

### 📍 Hito 1 (Días 1-6): Diseño UX/UI + Núcleo Backend (Identity y Plan)

| Tarea | Desarrollador | Descripción | Depende de | Estado |
| :--- | :--- | :--- | :--- | :---: |
| **1.1a** | Laura | Design tokens CSS compatibles con `$jsonSchema` (4 temas base), Onboarding (Módulo 1), Catálogo de Temas (Módulo 5) y los 5 estados visuales (`LOADING`, `LOADED`, `EMPTY`, `QUOTA_LOCKED_403`, `ERROR`). | n/a | `[ ]` |
| **1.1b** | Sebastián | Selector Multi-Perfil (Módulo 2), Editor de Enlaces (3), Previsualizador Móvil en Vivo (4) y Fachada Pública `/:username` (8). Handoff comprometido el Día 6. | n/a | `[ ]` |
| **1.2** | Mario y Marcelo | Cerrar `US-02` en `symbiolink-api-gateway` (Middlewares, Guards con Redis Layerbase, Reverse Proxy `/*path` y errores RFC 9457). *Hecha el 2026-11-04 dentro del [[Sprint-00-infraestructura-zero-trust-gateway\|Sprint 00]] (PR #12 a #15, #18 y #20), con SonarQube Rating A.* | n/a | `[x]` |
| **1.3** | Mario | `RegisterAccountUseCase` (Argon2id), `LoginUseCase`, `LogoutUseCase` (revocación del JTI en Redis) y `OutboxRelay` en `symbiolink-ms-identity`. | 1.4a (blando: puede usar claves de desarrollo) | `[ ]` |
| **1.4a** | Marcelo | Par de claves RSA para JWT. | n/a | `[ ]` |
| **1.4b** | Marcelo | `BasicPlanStrategy`, `UserRegisteredInboxConsumer` idempotente y `GET /api/v1/plans/me` en `symbiolink-ms-plan`. | 1.3 (blando: evento simulado hasta el E2E) | `[ ]` |

### 📍 Hito 2 (Días 7-12): Creación de Componentes Angular + Backend de Perfil y Temas

| Tarea | Desarrollador | Descripción | Depende de | Estado |
| :--- | :--- | :--- | :--- | :---: |
| **2.1** | Marcelo | Componentes Dumb (`ChangeDetectionStrategy.OnPush`, `input.required()`, `output()`) y Smart Containers de Auth y Dashboard en `symbiolink-web-client`, basados en el diseño de Laura y Sebastián. | 1.1a y 1.1b (duro, handoff del Día 6); 2.4 (blando, para el Catálogo de Temas) | `[ ]` |
| **2.2** | Mario | `AuthStateService` con Signals, `jwtAuthInterceptor`, `rfc9457ErrorInterceptor`, `authSessionGuard` y routing híbrido (Zona A SSR, Zona B CSR), conectados a los componentes de Marcelo. | 2.1 (duro para conectar; el servicio y los interceptores se pueden escribir antes); 1.3 (blando: tokens reales) | `[ ]` |
| **2.3** | Sebastián | En `symbiolink-ms-profile`: consumer de `profile.user-registered.queue`, `CreateProfileUseCase` (bloqueo pesimista sobre cuota) y `ClaimUsernameUseCase` (anti-IDOR `(id, accountId)`). | 1.3 (blando: evento simulado hasta el E2E) | `[ ]` |
| **2.4** | Laura | En `symbiolink-ms-template`: `GET /api/v1/templates` y `GET /api/v1/templates/:code` sobre MongoDB Atlas. Después, validar fidelidad visual de los componentes en `symbiolink-web-client`. | Catálogo: n/a. Revisión visual: 2.1 (duro) | `[ ]` |

### 📍 Hito 3 (Días 13-14): Integración E2E y Quality Gate

| Tarea | Desarrollador | Descripción | Depende de | Estado |
| :--- | :--- | :--- | :--- | :---: |
| **3.1** | Equipo completo | E2E: *Registro en UI -> Emisión de evento AMQP -> Creación de plan BASICO y cuota de perfil -> Login JWT -> Reclamo de `@username` en Dashboard*. | 1.3, 1.4b, 2.1, 2.2, 2.3 y 2.4 (duro) | `[ ]` |
| **3.2** | Equipo completo | Quality Gates (0 warnings, funciones <= 20 líneas, complejidad cognitiva <= 8, `mypy --strict`, JUnit y Vitest al 100%). | 3.1 (blando: las pruebas unitarias de cada tarea corren antes) | `[ ]` |

**Ruta crítica:** 1.1a y 1.1b → 2.1 → 2.2 → 3.1. **Cadena de eventos:** 1.3 → 1.4b y 2.3 → 3.1.

---

## 🔗 Navegación
- [[Product-Backlog]] · [[MOC-SymbioLink]] · [[Sprint-00-infraestructura-zero-trust-gateway]] · [[Fase-1-Registro-y-Alta-Identity]] · [[Modulos-UI-Stitch-Angular]] · [[Sprints.base]]

