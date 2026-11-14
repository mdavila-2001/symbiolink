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
updated: 2026-11-14
related:
  - "[[MOC-SymbioLink]]"
  - "[[Product-Backlog]]"
  - "[[Sprint-01-identidad-planes-diseno-componentes]]"
  - "[[Sprint-02-fachada-publica-perfil-y-analitica]]"
  - "[[Sprint-03-cobro-suscripcion-y-capacidades-pro]]"
  - "[[MVP-Walking-Skeleton-Blueprint]]"
  - "[[ADR-016-ms-payments-Servicio-Aparte-Checkout-Alojado-y-Webhook]]"
  - "[[Estado-ms-payment-Scaffold-Gradle]]"
---

# 📊 Avance frente al enunciado del Proyecto 01 (Ingeniería Web 3)

Corte al **2026-11-13** sobre `dev` en el commit `0a0b443` (Sprint 02 integrado, PR #46). Compara lo que pide el enunciado académico "Plataforma de enlaces personales" con lo que hay en el código.

> [!NOTE]
> **Cómo se midió.** Cada fila se contrastó con el código: endpoints, casos de uso, listeners, rutas y servicios del web-client. Las cifras de tests son las registradas en [[Sprint-02-fachada-publica-perfil-y-analitica]]; en esta revisión **no se volvieron a ejecutar** las suites ni el E2E.

Estados: **Hecho** (funciona de punta a punta, interfaz incluida) · **Parcial** (hay una parte real y falta otra) · **Pendiente** (no hay implementación).

## 🧮 Resumen

| Bloque del enunciado | Hecho | Parcial | Pendiente |
| :--- | :---: | :---: | :---: |
| Funcionalidades esperadas (13) | 2 | 11 | 0 |
| Criterios técnicos obligatorios (6) | 5 | 1 | 0 |
| Microservicios sugeridos (5) | 5 | 0 | 0 |

> [!IMPORTANT]
> **El backend cubre casi todo el enunciado; la brecha está en el web-client.** Tras el Sprint 02 existen enlaces, lectura pública, avatar, bloques, analítica y redirección `/go/:linkId`, verificados por API con el runner de 19 pasos. Pero la interfaz todavía no consume esos servicios: `LinksApiClient` no lo inyecta ningún componente ni servicio, la página `/:username` resuelve el perfil desde datos locales (`resolvePublicProfileByUsername`) y no hay clientes HTTP para templates, media, detalles del perfil ni estadísticas. Un usuario real aún no puede crear un enlace en el panel y verlo en su página pública.

## ✅ 1. Funcionalidades esperadas

### Perfil y contenido

| # | Requisito del enunciado | Estado | Evidencia en `dev` | Falta |
| :-: | :--- | :--- | :--- | :--- |
| 1 | Registro e inicio de sesión | **Hecho** | `ms-identity`: `POST /api/v1/auth/register`, `/login`, `/refresh`, `/logout`. Web-client con sesión, interceptores y guards. | — |
| 2 | Nombre de usuario único y página pública | **Parcial** | `claim-username` con unicidad. `GET /api/v1/public/profiles/{username}` con vista sanitizada. Ruta SSR `/:username` con OpenGraph y JSON-LD. | La página SSR no llama al endpoint público: pinta el perfil local de `WorkspaceFacadeService`. |
| 3 | Foto, nombre, descripción y redes sociales | **Parcial** | `PATCH /api/v1/profiles/{id}/details` y `/avatar`; `ms-media`: `POST /api/v1/media/upload` (magic numbers, SHA-256, WebP). Redes como bloque `SOCIALS_GROUP`. | El web-client no tiene cliente HTTP para detalles, avatar ni subida. |
| 4 | Creación, edición, orden y activación de enlaces | **Parcial** | `ms-profile`: crear, listar, editar, activar, desactivar, reordenar y borrar, con cuota y anti-IDOR. Ruta `/dashboard/links` y `LinksApiClient` en el web-client. | `LinksApiClient` no está conectado: el editor trabaja sobre signals locales. |
| 5 | Bloques de texto, imagen o contacto (extensión) | **Parcial** | Composite en el dominio (`LINK`, `HEADER`, `SOCIALS_GROUP`, `MEDIA_EMBED`, `CONTAINER`) y `POST /api/v1/profiles/{id}/blocks`. | Solo creación (sin editar ni borrar bloques) y sin conexión desde la interfaz. Es extensión opcional. |

### Administración y seguimiento

| # | Requisito del enunciado | Estado | Evidencia en `dev` | Falta |
| :-: | :--- | :--- | :--- | :--- |
| 6 | Panel privado para administrar el perfil | **Parcial** | `/dashboard` y `/dashboard/links` protegidos; plan, cuota, alta de perfil y `@username` contra el backend real. | Enlaces, detalles, tema y estadísticas con datos reales (filas 3, 4, 7 y 11). |
| 7 | Visitas al perfil y clics por enlace | **Parcial** | `ms-analytics`: `POST /api/v1/analytics/visits` (`202`), consumer de `link.clicked` emitido por `/go/{linkId}` vía Outbox, rollups diarios y `GET /api/v1/analytics/profiles/{id}/dashboard`. Beacon en la página pública. | Vista de estadísticas en el panel. La ingesta es síncrona (DT-01) y no hay conteo de visitantes únicos. |
| 8 | Enlaces más utilizados y resumen por período | **Parcial** | El dashboard devuelve clics de hoy y totales por enlace, suficientes para ordenar. | Consulta por rango de fechas (hoy solo hay "hoy" y "total") y su vista en el panel. |
| 9 | Rol administrador para usuarios, templates y niveles | **Parcial** | `Role` en el JWT. `ms-template`: crear, publicar y desactivar con `AdminRoleGuard`. El gateway ya enruta `admin/users` y `admin/plans`. | Los endpoints de administración de usuarios (`ms-identity`) y de niveles (`ms-plan`) no existen, ni el panel admin. |
| 10 | La página pública funciona sin iniciar sesión | **Parcial** | `/:username` sin guard; el gateway deja pasar sin token `/api/v1/public/profiles/`, `/go/` y el beacon de visitas. | Depende de la fila 2: que la página lea el perfil real. |

### Templates y niveles de acceso

| # | Requisito del enunciado | Estado | Evidencia en `dev` | Falta |
| :-: | :--- | :--- | :--- | :--- |
| 11 | Varios diseños con previsualización y selección | **Parcial** | `ms-template`: `GET /api/v1/templates` y `/{code}` (4 temas). `ms-profile`: `PATCH /api/v1/profiles/{id}/template`. Catálogo visual y `ThemeEngineService` en el web-client. | El web-client no consume `ms-template` ni guarda la selección en `ms-profile`. |
| 12 | Diseños restringidos por nivel | **Parcial** | `isPremium` en el template y `premium_templates` proyectado en `ms-profile`. | `UpdateProfileCustomizationUseCase` no valida el tema premium contra el nivel de la cuenta. |
| 13 | Al menos dos niveles, sin pago real | **Hecho** | `ms-plan`: `BASICO`, `PRO`, `ENTERPRISE` con upgrade y downgrade. `ms-profile` consume `profile.entitlements-changed.queue` y aplica cuota de perfiles y de enlaces activos con bloqueo pesimista. | Programación de enlaces y quitar la marca quedan para el Sprint 03. El upgrade pasará a depender del cobro simulado (sección 4). |

## 🏛️ 2. Criterios técnicos obligatorios

| Criterio | Estado | Evidencia | Falta |
| :--- | :--- | :--- | :--- |
| API Gateway como punto de entrada | **Hecho** | Proxy `/*path`, CORS por lista blanca, rate limit (general y por IP en visitas), blacklist JTI y RFC 9457. | — |
| DDD (entidades, value objects, agregados) | **Hecho** | `ms-identity`, `ms-profile` (perfil, enlaces, Composite de bloques), `ms-plan`, `ms-template`, `ms-media`. | — |
| Arquitectura limpia (dominio, aplicación, infraestructura, exposición) | **Parcial** | Capas con tests de arquitectura en los servicios Java y Python; hexagonal en `ms-template`. | `ms-analytics` es plano: controlador, servicio con SQL y consumer en la raíz de `src/`. Conviene separarlo o justificarlo en la defensa. |
| CQRS donde corresponda | **Hecho** | `ms-analytics`: escritura por beacon y eventos, lectura sobre rollups diarios. | Desacoplar la ingesta por cola (DT-01). |
| Eventos para hechos relevantes | **Hecho** | `user.registered`, `plan.entitlements.changed`, `template.policy.changed` y `link.clicked`, con Outbox e Inbox ([[Catalogo-Eventos-AMQP-RabbitMQ]]). | La visita al perfil entra por HTTP, no como evento `ProfileVisited` publicado en el broker. |
| Patrones de diseño justificados | **Hecho** | Strategy (planes), State (perfil y pagos), Composite (bloques), Builder y Prototype (templates), Outbox/Inbox, Chain of Responsibility (gateway). ADR-007 a ADR-016. | — |

## 🧩 3. Microservicios sugeridos por el enunciado

| Servicio del enunciado | Servicio SymbioLink | Estado | Nota |
| :--- | :--- | :--- | :--- |
| Identity Service | `ms-identity` | **Hecho** | Falta la gestión de usuarios por el admin (fila 9). |
| Profile Service | `ms-profile` | **Hecho** | Falta validar el tema premium (fila 12). |
| Template Service | `ms-template` | **Hecho** | Sin consumir desde el web-client (fila 11). |
| Access / Plan Service | `ms-plan` | **Hecho** | Falta la asignación de nivel por el admin (fila 9). |
| Analytics Service | `ms-analytics` | **Hecho** | Sin capas y con ingesta síncrona; falta la consulta por período (fila 8). |

> [!NOTE]
> `ms-media` no figura entre los servicios sugeridos; respalda la foto de perfil (fila 3). `ms-payment` tampoco figura y cambia el plan del proyecto: ver la sección 4.

## 💳 4. Pagos: qué cambia en el plan

El equipo decidió el 2026-11-10 cobrar las suscripciones en un servicio aparte ([[ADR-016-ms-payments-Servicio-Aparte-Checkout-Alojado-y-Webhook]], aún `proposed`). Con eso el nivel de acceso deja de asignarse gratis: el plan cambia cuando llega `payment.succeeded`.

> [!IMPORTANT]
> **Compatibilidad con el enunciado.** El enunciado dice que "no existirá un proceso de pago real". La pasarela es **simulada** (`MockPaymentGateway`, webhook `/webhooks/mock`), así que no se cobra dinero y el requisito se cumple. En la defensa conviene presentarlo así: una extensión que demuestra eventos, idempotencia y consistencia eventual, no un cobro real.

| Pieza | Estado en `dev` | Falta |
| :--- | :--- | :--- |
| `ms-payment` (Spring Boot, Gradle) | **Hecho:** `POST /api/v1/payments/checkout-sessions`, `GET /api/v1/payments/{paymentId}`, `POST /api/v1/payments/webhooks/mock`, expiración de pendientes, Outbox y relay ([[Estado-ms-payment-Scaffold-Gradle]]). | Servicio en el Compose y base de pagos en el stack E2E. |
| Broker | **Hecho:** `plan.payment-result.queue` con `payment.succeeded` y `payment.failed` en `definitions.json`. | — |
| `ms-plan` | **Pendiente:** nada en `dev` consume la cola; `POST /api/v1/plans/upgrade` sigue subiendo a PRO sin pagar. | Consumer con inbox idempotente y cierre del upgrade directo. Hay una rama `feat/ms-plan-payment-consumer` subida y sin fusionar. |
| `api-gateway` | **Pendiente:** no enruta `/api/v1/payments`. | Ruta autenticada y webhook alcanzable solo desde la red interna. |
| `web-client` | **Pendiente:** el botón de upgrade llama al cambio de plan directo. | Paso de checkout simulado y reintento de `GET /api/v1/plans/me` tras el pago. |

Este trabajo ya está propuesto como **US-10** en [[Sprint-03-cobro-suscripcion-y-capacidades-pro]], junto con **US-11** (enlaces programados, ocultar marca y templates premium, que cierra la fila 12) y **US-13** (panel y página pública con enlaces reales): 21 pts frente a un forecast de 18.

> [!IMPORTANT]
> **Decisión del PO (2026-11-14):** **US-13** (panel y página pública con enlaces reales, 5 pts) entra al Sprint 03 y **US-12** sale y vuelve al backlog. El sprint queda en 21 pts con US-10, US-11 y US-13 y cubre las filas 2, 4, 6, 10 y 12. Siguen sin sprint las filas 3, 7, 8, 9 y 11 (US-14 a US-16).

## 🎯 5. Plan de cierre propuesto

Propuesta para el planning; el orden y el compromiso los decide el Product Owner. US-13 está en la nota [[Sprint-03-cobro-suscripcion-y-capacidades-pro]]; US-14 a US-16 están redactadas en [[Product-Backlog#Propuestas sin ordenar (brecha frente al enunciado)|Product-Backlog]].

1. **US-13, web-client con perfil y enlaces reales (Sprint 03):** página `/:username` contra `GET /api/v1/public/profiles/{username}` y editor de enlaces contra `LinksApiClient`. Cierra las filas 2, 4, 6 y 10; es lo que se ve en la demo y lo que US-11 necesita para mostrarse.
2. **US-10, cobro simulado (Sprint 03):** cierra el upgrade gratuito. Depende de aceptar ADR-016.
3. **US-14, estadísticas en el panel y resumen por período.** Cierra las filas 7 y 8.
4. **US-15, personalización desde el panel:** detalles, avatar y selección de template. Cierra las filas 3 y 11; la validación del tema premium (fila 12) va en US-11.
5. **US-16, administración de usuarios y niveles** (fila 9).
6. **US-11, capacidades PRO (Sprint 03)**, y después **US-12**, cascada de downgrade, que quedó fuera del sprint.
7. **Capas en `ms-analytics`** antes de la defensa, o un ADR que justifique dejarlo plano; DT-01 sigue a cargo de Mario.

> [!WARNING]
> Con US-11 dentro y US-12 fuera, una cuenta que baja a BASICO conserva marca oculta, tema premium y programaciones hasta que se implemente la cascada.

---

## 🔗 Navegación
- [[MOC-SymbioLink]] · [[Product-Backlog]] · [[Sprint-02-fachada-publica-perfil-y-analitica]] · [[Sprint-03-cobro-suscripcion-y-capacidades-pro]] · [[Catalogo-Contratos-Endpoints-REST]] · [[ADR-016-ms-payments-Servicio-Aparte-Checkout-Alojado-y-Webhook]]
