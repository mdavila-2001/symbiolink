# Sprint 01: Identidad, Planes, Diseño UX/UI y Componentes Angular

> **Sprint Goal:** Completar el diseño UX/UI de la plataforma, implementar el flujo backend de Registro, Autenticación (`symbiolink-ms-identity`), Aprovisionamiento de Plan (`symbiolink-ms-plan`), Alta Inicial de Perfil (`symbiolink-ms-profile`) y Catálogo de Temas (`symbiolink-ms-template`), y construir los componentes e integración en Angular 21+ (`symbiolink-web-client`).
>
> **Periodo:** 2026-11-02 al 2026-11-15 (14 días / 2 semanas)  
> **Capacidad / Equipo:** 4 Desarrolladores: Marcelo, Mario, Sebastián y Laura  
> **Puntos Comprometidos:** 18 Story Points (la US-02, 5 pts, se cerró en el Sprint 00 el 2026-11-04)  
> **Estado:** `active` / cierre técnico del Hito 3 hecho el 2026-11-07: **13/18 pts** (US-03 y US-04 `done`; US-05 `in-sprint` a la espera de `ms-template`, decisión del PO el 2026-11-09)

---

## 1. Contexto y Objetivos del Sprint

Tras el establecimiento exitoso de la infraestructura Zero-Trust, el broker RabbitMQ y las bases de datos en el Sprint 00, el **Sprint 01** pone en marcha la **Oleada 1 del Walking Skeleton** conectando de extremo a extremo el flujo de identidad y presencia:

1. **Cierre Perimetral del API Gateway (US-02, completado en el Sprint 00 el 2026-11-04):** Implementación de la cadena de responsabilidad con CORS Whitelist, Rate Limiter Redis (60 req/min), autenticación JWT con blacklist JTI y Reverse Proxy Express v5 (`/*path`) con errores RFC 9457.
2. **Núcleo de Identidad y Autenticación (US-03):** Registro atómico en `symbiolink-ms-identity` con hash criptoseguro Argon2id, Transactional Outbox, emisión de tokens JWT asimétricos (RSA) y worker de publicación a RabbitMQ.
3. **Aprovisionamiento Asíncrono de Planes (US-04):** Consumo idempotente de `plan.user-registered.queue` en `symbiolink-ms-plan`, creación de suscripción `BASICO` ($0.00) y patrón Strategy para cuotas.
4. **Diseño UX/UI Integral y Handoff (Fase 1 de US-05):** Creación del sistema de diseño en Figma/Stitch con 4 temas base (tokens BSON Mongo), los 8 módulos de interfaz y especificación de los 5 estados de pantalla.
5. **Creación de Componentes e Integración Frontend (symbiolink-web-client):** Implementación en Angular 21+ de los componentes Dumb `OnPush`, Smart Containers y capa de servicios con Signals e interceptores HTTP.

---

## 2. Dinámica de Equipo (Distribución Full-Stack Cruzada)

El equipo de 4 desarrolladores se organiza de forma secuenciada y cruzada para eliminar tiempos muertos:

| Desarrollador | Semana 1 (Días 1 - 6) | Semana 2 (Días 7 - 14) |
| :--- | :--- | :--- |
| **Laura** | **Diseño UX/UI (Figma / Stitch):** Tokens de diseño (compatibles con MongoDB Atlas), pantallas de Auth, Dashboard Shell y los 5 estados visuales (`LOADING`, `LOADED`, `EMPTY`, `QUOTA_LOCKED_403`, `ERROR`). | **Backend (`symbiolink-ms-template`) & QA Visual:** Implementación de endpoints de catálogo de temas (`GET /api/v1/templates`) y validación de fidelidad visual en `symbiolink-web-client`. |
| **Sebastián** | **Diseño UX/UI (Figma / Stitch):** Flujos de interacción: Selector Multi-Perfil, Editor de Enlaces, Live Mobile Preview y Fachada Pública `/:username`. | **Backend (`symbiolink-ms-profile` Fase 1):** Consumer `profile.user-registered.queue` (cuotas `max_profiles=1`, `max_links=5`), `CreateProfileUseCase` con bloqueo pesimista y `ClaimUsernameUseCase` (anti-IDOR). |
| **Marcelo** | **Backend (`symbiolink-ms-plan` & Infra):** Generación de par de claves RSA para JWT, validación Redis Layerbase y desarrollo de **US-04** en `symbiolink-ms-plan` (Python/Django: Strategy Pattern e Idempotent Inbox Consumer). | **Frontend — Creación de Componentes (`symbiolink-web-client`):** Tras recibir el diseño en el Día 6, **Marcelo crea todos los componentes en Angular 21+** (Dumb `OnPush` con Signals, componentes de 5 estados y Smart Containers). |
| **Mario** | **Backend (`symbiolink-ms-identity`):** Inicio de **US-03** en `symbiolink-ms-identity` (Java 27: Registro Argon2id, Login/Logout JWT y Outbox Relay hacia RabbitMQ). | **Frontend (`symbiolink-web-client` Infra & Estado):** Implementación de routing híbrido (SSR/CSR), `AuthStateService` con Signals, interceptores (`jwtAuthInterceptor`, `rfc9457ErrorInterceptor`) y `authSessionGuard` conectados a los componentes de Marcelo. |

---

## 3. Sprint Backlog

| ID | Historia de Usuario / Alcance | Pts | Responsables | Servicio / Componente | Estado |
| :--- | :--- | :---: | :--- | :--- | :---: |
| ~~**US-02**~~ | *(Cerrada en el Sprint 00 el 2026-11-04; no suma a los 18 pts)* API Gateway con Cadena de Responsabilidad y Proxy | (5) | Mario + Marcelo | `apps/symbiolink-api-gateway` | `done` |
| **US-03** | Registro, Autenticación Argon2id, JWT y Outbox en `symbiolink-ms-identity` | 8 | Mario | `apps/symbiolink-ms-identity` | `done` |
| **US-04** | Aprovisionamiento Idempotente y Estrategia de Planes en `symbiolink-ms-plan` | 5 | Marcelo | `apps/symbiolink-ms-plan` | `done` |
| **US-05 (F1)**| Diseño UX/UI, Catálogo de Temas (`symbiolink-ms-template`), Alta Inicial (`symbiolink-ms-profile`) y Componentes Angular | 5 | Laura, Sebastián, Marcelo y Mario | `apps/symbiolink-ms-template`, `apps/symbiolink-ms-profile`, `apps/symbiolink-web-client` | `in-sprint` |

---

## 4. Hitos y Desglose de Tareas

### Hito 1 (Días 1 - 6): Diseño UX/UI + Núcleo Backend (Identity, Plan)
- **Tarea 1.1: Diseño UX/UI Completo (Laura & Sebastián)**
  - Definición de Design Tokens compatibles con BSON MongoDB Atlas (`MINIMAL`, `DARK`, `CREATOR`, `PROFESSIONAL`).
  - Diseño de los 8 módulos de interfaz contemplando los 5 estados de pantalla.
  - Handoff documentado con especificación de inputs y outputs para el Día 6.
- **Tarea 1.2: Cierre Perimetral del API Gateway (Mario & Marcelo)** — *hecha el 2026-11-04 dentro del Sprint 00 (PR #12 a #15, #18 y #20)*
  - `CorsWhitelistMiddleware` y `RedisRateLimiterGuard` (60 req/min por IP en Layerbase Redis).
  - `JwtAuthGuard` con validación asimétrica y chequeo de `jti` en lista negra.
  - `ReverseProxyController` Express v5 (`/*path`) y formateador RFC 9457 `ProblemDetails`.
- **Tarea 1.3: Registro y Outbox en `symbiolink-ms-identity` (Mario)**
  - Capa de dominio hexagonal en Java 27 sin imports de Spring/JPA.
  - `RegisterAccountUseCase` (`POST /api/v1/auth/register`) con hash Argon2id y Outbox atómico.
  - `LoginUseCase` y `LogoutUseCase` con revocación en Redis.
  - Worker Outbox Relay publicando al exchange `symbiolink.events.topic`.
- **Tarea 1.4: Planes y Cuotas en `symbiolink-ms-plan` (Marcelo)**
  - Modelado de dominio inmutable en Python 3.12 (`@dataclass(frozen=True)` con `mypy --strict`).
  - Patrón Strategy (`BasicPlanStrategy`: 1 perfil, 5 links activos, $0.00).
  - Consumer AMQP idempotente para `plan.user-registered.queue`.
  - Endpoint `GET /api/v1/plans/me`.

### Hito 2 (Días 7 - 12): Creación de Componentes Angular + Backend de Perfil y Temas
- **Tarea 2.1: Creación de Componentes en Angular 21+ (Marcelo)**
  - Configuración de tokens CSS y variables de diseño en `symbiolink-web-client`.
  - Componentes transversales de los 5 estados (`SkeletonLoaderComponent`, `EmptyStateCardComponent`, `ProblemDetailsBannerComponent`, `QuotaUpgradeModalComponent`).
  - Dumb Components `OnPush` con Signals: `RegisterFormComponent`, `LoginFormComponent`, `DashboardNavbarComponent`, `ProfileSwitcherDropdownComponent`, `LiveDevicePreviewComponent`.
  - Smart Containers: `AuthPageContainerComponent` y `DashboardHomeContainerComponent` con `@switch (state())`.
- **Tarea 2.2: Servicios, Interceptores y Guardias en Angular (Mario)**
  - Configuración de routing: Zona A (`/:username`) con SSR y Zona B (`/auth/**`, `/dashboard/**`) con CSR puro (`noindex`).
  - `AuthStateService` reactivo con Signals.
  - `jwtAuthInterceptor` y `rfc9457ErrorInterceptor`.
  - `authSessionGuard` funcional conectado a los contenedores de Marcelo.
- **Tarea 2.3: Reacción al Registro e Inicialización en `symbiolink-ms-profile` (Sebastián)**
  - Consumer idempotente para `profile.user-registered.queue` inicializando proyección de derechos (`max_profiles=1`, `max_active_links=5`).
  - `CreateProfileUseCase` (`POST /api/v1/profiles`) con bloqueo pesimista `PESSIMISTIC_WRITE`.
  - `ClaimUsernameUseCase` (`POST /api/v1/profiles/:id/claim-username`) con anti-IDOR `(id, accountId)`.
- **Tarea 2.4: Catálogo de Temas en `symbiolink-ms-template` & QA Visual (Laura)**
  - Esquema Mongoose y endpoints `GET /api/v1/templates` y `GET /api/v1/templates/:code`.
  - Revisión de fidelidad visual, accesibilidad WCAG AA y responsividad en `symbiolink-web-client`.

### Hito 3 (Días 13 - 14): Integración E2E y Quality Gate
- **Tarea 3.1: Pruebas E2E de Extremo a Extremo (Los 4 Desarrolladores)** — *Hecha el 2026-11-07: runner `verify-sprint-01-e2e.mjs` 10/10 y Playwright 5/5 contra el stack real (ver `Guia-E2E-Local-Compose-Sprint-01` en el vault).*
  - Flujo: *Registro en UI -> Emisión AMQP -> Aprovisionamiento Plan BÁSICO -> Cuota Perfil inicializada -> Login JWT -> Dashboard con plan activo y reclamo de @username*.
- **Tarea 3.2: Quality Gate y Cierre del Sprint** — *Hecha el 2026-11-07 con salidas reales de las suites; SonarQube no se ejecutó en este hito (detalle en la nota del vault).*
  - Cero warnings de linter, funciones <= 20 líneas, complejidad cognitiva <= 8, SonarQube Rating 'A'.

---

## 5. Criterios de Aceptación Formales (Given - When - Then)

```gherkin
Feature: Registro Atómico y Transactional Outbox
  Scenario: Alta de usuario y emisión de evento de integración
    Given un correo electrónico no registrado y una contraseña de alta entropía
    When el cliente invoca POST /api/v1/auth/register
    Then symbiolink-ms-identity persiste la cuenta con hash Argon2id
    And almacena el evento UserRegisteredIntegrationEvent en identity_infra.outbox_messages en la misma transacción
    And el Outbox Relay publica el evento en symbiolink.events.topic sin pérdida de mensajes.

Feature: Aprovisionamiento Automático de Plan Básico
  Scenario: Consumo asíncrono e idempotente del registro
    Given el evento UserRegisteredIntegrationEvent en la cola plan.user-registered.queue
    When symbiolink-ms-plan consume el mensaje
    Then se crea una suscripción BÁSICO ($0.00) con límite de 1 perfil y 5 enlaces
    And si el mensaje se reentrega, la idempotencia previene registros duplicados.

Feature: Máquina de Estados Exhaustiva en Frontend
  Scenario: Renderizado de los 5 estados en contenedor Smart
    Given el contenedor Smart de Dashboard en Angular 21+
    When cambia la señal reactiva state()
    Then el bloque @switch renderiza exclusivamente el componente Dumb correspondiente:
      | State             | Componente Renderizado         |
      | LOADING           | SkeletonLoaderComponent        |
      | LOADED            | DashboardHomeComponent         |
      | EMPTY             | EmptyStateCardComponent        |
      | QUOTA_LOCKED_403  | QuotaUpgradeModalComponent     |
      | ERROR             | ProblemDetailsBannerComponent  |
```

---

## 6. Definition of Done (DoD)

1. **Clean Code & Métricas:** Funciones <= 20 líneas, máximo 3 argumentos, complejidad cognitiva $\le 8$.
2. **Arquitectura Hexagonal:** Cero dependencias de framework en capas `domain/`.
3. **Frontend Angular 21+:** 100% Standalone, `ChangeDetectionStrategy.OnPush` en componentes Dumb, reactividad con Signals (`input.required()`, `output()`), cero uso de `any`.
4. **Manejo de Errores RFC 9457:** Todas las excepciones transformadas a `ProblemDetails`.
5. **Testing F.I.R.S.T.:** Pruebas unitarias en verde (JUnit 5 en Java, pytest en Python, Vitest en Node/Angular).
6. **Seguridad Zero-Trust & Anti-IDOR:** Toda lectura y mutación valida la tupla `(id, accountId)`.

