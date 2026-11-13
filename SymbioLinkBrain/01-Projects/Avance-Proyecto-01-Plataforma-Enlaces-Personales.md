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
| 13 | Al menos dos niveles, sin pago real | **Hecho** | `ms-plan`: `BASICO`, `PRO`, `ENTERPRISE` con upgrade y downgrade. `ms-profile` consume `profile.entitlements-changed.queue` y aplica cuota de perfiles y de enlaces activos con bloqueo pesimista. | Programación de enlaces y quitar la marca quedan para el Sprint 03. Ver la nota sobre `ms-payment` abajo. |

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

> [!WARNING]
> **Dos servicios fuera del enunciado.** `ms-media` respalda la foto de perfil (fila 3). `ms-payment` (checkout alojado y webhook simulados, [[ADR-016-ms-payments-Servicio-Aparte-Checkout-Alojado-y-Webhook]]) no lo pide el enunciado, que dice de forma explícita que **no existirá un proceso de pago real**. Hay que poder justificarlo en la presentación como simulación, y cuidar que no le quite tiempo a las filas parciales.

## 🎯 4. Orden sugerido para cerrar la brecha

Propuesta para el planning; el orden lo decide el Product Owner ([[Product-Backlog]]).

1. **Conectar el web-client al backend del Sprint 02:** página `/:username` contra `GET /api/v1/public/profiles/{username}` y editor de enlaces contra `LinksApiClient`. Cierra las filas 2, 4, 6 y 10 y es lo que se ve en la demo.
2. **Estadísticas en el panel:** vista sobre el dashboard de `ms-analytics` y consulta por rango de fechas. Cierra las filas 7 y 8.
3. **Personalización:** clientes de detalles, avatar y templates, y validación del tema premium en `ms-profile`. Cierra las filas 3, 11 y 12.
4. **Administración** (fila 9): usuarios y niveles no tienen historia en el backlog; hay que crearla en [[Fase-6-Administracion-Moderacion-y-Templates]].
5. **Capas en `ms-analytics`** antes de la defensa, o un ADR que justifique dejarlo plano.

---

## 🔗 Navegación
- [[MOC-SymbioLink]] · [[Product-Backlog]] · [[Sprint-02-fachada-publica-perfil-y-analitica]] · [[Catalogo-Contratos-Endpoints-REST]]
