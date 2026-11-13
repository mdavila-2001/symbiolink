---
title: "Avance frente al enunciado del Proyecto 01: Plataforma de enlaces personales"
type: project
status: active
tags:
  - project/avance
  - project/proyecto-01
  - scrum/seguimiento
aliases:
  - "Avance Proyecto 01"
  - "Matriz de avance del enunciado"
date: 2026-11-13
updated: 2026-11-13
related:
  - "[[MOC-SymbioLink]]"
  - "[[Product-Backlog]]"
  - "[[Sprint-01-identidad-planes-diseno-componentes]]"
  - "[[Sprint-02-fachada-publica-perfil-y-analitica]]"
  - "[[MVP-Walking-Skeleton-Blueprint]]"
---

# 📊 Avance frente al enunciado del Proyecto 01 (Ingeniería Web 3)

Corte al **2026-11-13** sobre la rama `dev` (commit `db476bc`). Compara lo que pide el enunciado académico "Plataforma de enlaces personales" con lo que hay en el código.

> [!NOTE]
> **Cómo se midió.** Cada fila se contrastó con el código de `dev`: endpoints, casos de uso, listeners, rutas del web-client y topología AMQP. Las cifras de tests son las registradas en [[Sprint-01-identidad-planes-diseno-componentes]]; en esta revisión **no se volvieron a ejecutar** las suites.

Estados: **Hecho** (funciona de punta a punta) · **Parcial** (hay una parte real y falta otra) · **Pendiente** (no hay implementación).

## 🧮 Resumen

| Bloque del enunciado | Hecho | Parcial | Pendiente |
| :--- | :---: | :---: | :---: |
| Funcionalidades esperadas (13) | 2 | 6 | 5 |
| Criterios técnicos obligatorios (6) | 4 | 2 | 0 |
| Microservicios sugeridos (5) | 2 | 2 | 1 |

> [!IMPORTANT]
> El esqueleto (cuentas, planes, gateway, eventos, catálogo de temas) está hecho. Lo que el enunciado muestra en su portada, **una página pública con enlaces reales y sus estadísticas, todavía no existe**: `ms-profile` no tiene enlaces ni lectura pública, `ms-analytics` es solo el scaffold de NestJS y el web-client pinta perfiles, enlaces y temas con datos de demostración.

## ✅ 1. Funcionalidades esperadas

### Perfil y contenido

| # | Requisito del enunciado | Estado | Evidencia en `dev` | Falta |
| :-: | :--- | :--- | :--- | :--- |
| 1 | Registro e inicio de sesión | **Hecho** | `ms-identity`: `POST /api/v1/auth/register`, `/login`, `/refresh`, `/logout` (Argon2id, JWT RS256, blacklist en Redis). Web-client con `AuthStateService`, interceptores y guards. E2E del Sprint 01. | — |
| 2 | Nombre de usuario único y página pública | **Parcial** | `POST /api/v1/profiles/{id}/claim-username` con unicidad y prueba de carrera. Ruta SSR `/:username` con OpenGraph y JSON-LD. | `GET /api/v1/public/profiles/:username` no existe; la página se pinta con el perfil de demostración de `WorkspaceFacadeService`. |
| 3 | Foto, nombre, descripción y redes sociales | **Pendiente** | Solo `displayName` al crear el perfil. Componentes visuales listos. | `PATCH …/details`, redes sociales y subida de foto (`ms-media` es el scaffold de Django). |
| 4 | Creación, edición, orden y activación de enlaces | **Pendiente** | Componentes del editor de enlaces en el web-client y tablas en el DDL `02_symbiolink_profile_db.sql`. | Entidad de enlace, casos de uso y los 6 endpoints de US-07a. |
| 5 | Bloques de texto, imagen o contacto (extensión) | **Pendiente** | `CompositeBlockRendererComponent` en el web-client. | Composite en el dominio de `ms-profile` y `POST …/blocks`. Es extensión opcional del alcance. |

### Administración y seguimiento

| # | Requisito del enunciado | Estado | Evidencia en `dev` | Falta |
| :-: | :--- | :--- | :--- | :--- |
| 6 | Panel privado para administrar el perfil | **Parcial** | `/dashboard` CSR protegido; plan, cuota, alta de perfil y `@username` van contra el backend real. | Enlaces, detalles y temas siguen con datos locales (dependen de las filas 3, 4 y 11). |
| 7 | Visitas al perfil y clics por enlace | **Pendiente** | DDL `05_symbiolink_analytics_db.sql`, colas `profile.visited` / `link.clicked` en `definitions.json` y ruta pública `POST /api/v1/analytics/visits` en el gateway. | Todo `ms-analytics` (ingesta `202`, consumers, rollup) y el beacon del web-client. |
| 8 | Enlaces más utilizados y resumen por período | **Pendiente** | — | Consultas CQRS sobre el rollup y la vista de estadísticas. |
| 9 | Rol administrador para usuarios, templates y niveles | **Parcial** | `Role` (`ROLE_USER`, `ROLE_ADMIN`, `ROLE_MODERATOR`) en el JWT. `ms-template`: `POST /api/v1/admin/templates`, `PATCH …/publish`, `…/deactivate` con `AdminRoleGuard`. | Gestión de usuarios (listar, suspender), asignación de nivel por un admin (hoy el cambio de plan es autoservicio) y el panel admin en el web-client. |
| 10 | La página pública funciona sin iniciar sesión | **Parcial** | `/:username` no tiene guard y el gateway deja pasar `/api/v1/public/profiles/` sin token. | El mismo endpoint de lectura pública de la fila 2. |

### Templates y niveles de acceso

| # | Requisito del enunciado | Estado | Evidencia en `dev` | Falta |
| :-: | :--- | :--- | :--- | :--- |
| 11 | Varios diseños con previsualización y selección | **Parcial** | `ms-template`: `GET /api/v1/templates` y `/:code`, 4 temas con `$jsonSchema`. Web-client: catálogo de temas y `ThemeEngineService`. | El web-client no consume `ms-template` (no hay cliente HTTP); `/api/v1/templates` no está en las rutas públicas del gateway; `PATCH …/template` no existe en `ms-profile`. |
| 12 | Diseños restringidos por nivel | **Parcial** | `isPremium` en el template y `premium_templates` en los derechos del plan. | Nadie cruza ambos datos: la validación va al seleccionar el tema en `ms-profile`. |
| 13 | Al menos dos niveles, sin pago real | **Hecho** | `ms-plan`: `BASICO`, `PRO`, `ENTERPRISE` con Strategy; `GET /plans/me`, `POST /plans/upgrade` y `/downgrade` sin cobro; `max_profiles` aplicado en `ms-profile` con bloqueo pesimista. | `ms-profile` no consume `profile.entitlements-changed.queue`: tras un upgrade la cuota proyectada no cambia. Límite de enlaces, programación y marca dependen de la fila 4. |

## 🏛️ 2. Criterios técnicos obligatorios

| Criterio | Estado | Evidencia | Falta |
| :--- | :--- | :--- | :--- |
| API Gateway como punto de entrada | **Hecho** | `api-gateway`: proxy `/*path`, CORS por lista blanca, rate limit y blacklist JTI en Redis, RFC 9457 ([[ADR-005-Gateway-Redis-Fail-Closed-y-Layerbase]]). | — |
| DDD (entidades, value objects, agregados) | **Hecho** en 4 servicios | `ms-identity`, `ms-profile` (`Profile`, `Username`, `Entitlements`), `ms-plan`, `ms-template`. | Agregado de enlaces en `ms-profile`; dominio de `ms-analytics`. |
| Arquitectura limpia (dominio, aplicación, infraestructura, exposición) | **Hecho** en 4 servicios | Capas hexagonales con ArchUnit en Java; `domain/application/infrastructure/interfaces` en `ms-plan`; hexagonal en `ms-template` ([[ADR-015-ms-template-Arquitectura-Hexagonal-y-Outbox]]). | `ms-analytics` y `ms-media` son scaffolds. |
| CQRS donde corresponda | **Parcial** | Casos de uso de comando y de consulta separados en los servicios construidos. | El caso que lo justifica en la defensa (ingesta de eventos frente a consulta de rollups en `ms-analytics`) no está hecho. |
| Eventos para hechos relevantes | **Parcial** | `user.registered`, `plan.entitlements.changed` y `template.policy.changed` con Outbox y relay ([[Catalogo-Eventos-AMQP-RabbitMQ]]). | `ProfileVisited` y `LinkClicked`, los dos ejemplos del enunciado, solo están declarados en la topología. |
| Patrones de diseño justificados | **Hecho** | Strategy (planes), State (ciclo de vida del perfil), Builder y Prototype (templates), Outbox/Inbox, Chain of Responsibility (gateway). ADR-007 a ADR-015. | Composite (enlaces y bloques). |

## 🧩 3. Microservicios sugeridos por el enunciado

| Servicio del enunciado | Servicio SymbioLink | Estado | Nota |
| :--- | :--- | :--- | :--- |
| Identity Service | `ms-identity` | **Hecho** | Falta solo la gestión de usuarios por el admin (fila 9). |
| Profile Service | `ms-profile` | **Parcial** | Alta y `@username` hechos; enlaces, bloques, detalles y lectura pública pendientes (US-07). |
| Template Service | `ms-template` | **Parcial** | Catálogo y administración hechos; sin integrar con gateway público, web-client ni `ms-profile`. |
| Access / Plan Service | `ms-plan` | **Hecho** | US-04 cerrada. |
| Analytics Service | `ms-analytics` | **Pendiente** | Scaffold de NestJS (US-08). |

> [!TIP]
> `ms-media` (US-06) **no figura en el enunciado**. La foto de perfil sí, pero se puede cubrir de forma más simple. Conviene que el Product Owner decida si US-06 compite por el Sprint 02 con US-07, US-08 y US-09, que sí cubren requisitos explícitos.

## 🎯 4. Orden sugerido para cerrar la brecha

Propuesta para el planning; el orden lo decide el Product Owner ([[Product-Backlog]]).

1. **US-07a + US-07c** (`ms-profile`): enlaces y `GET /api/v1/public/profiles/:username`. Desbloquea las filas 2, 4, 6 y 10.
2. **US-09** (`web-client`): fachada y dashboard contra datos reales, y cliente de `ms-template` (filas 6 y 11).
3. **US-08** (`ms-analytics`): ingesta `202`, `ProfileVisited` / `LinkClicked` y rollup (filas 7 y 8, CQRS y eventos).
4. **US-07b**: detalles del perfil, selección de tema con validación de nivel y consumer de `entitlements-changed` (filas 3, 12 y 13).
5. **Administración** (fila 9): no tiene historia en el backlog; hay que crearla en [[Fase-6-Administracion-Moderacion-y-Templates]].

---

## 🔗 Navegación
- [[MOC-SymbioLink]] · [[Product-Backlog]] · [[Sprint-02-fachada-publica-perfil-y-analitica]] · [[Catalogo-Contratos-Endpoints-REST]]
