---
title: "Matriz Final de Cumplimiento: Plataforma de Enlaces Personales (SymbioLink)"
type: project
status: completed
tags:
  - project/avance
  - project/proyecto-01
  - project/cierre
  - scrum/seguimiento
aliases:
  - "Avance Proyecto 01"
  - "Matriz de avance del enunciado"
  - "Matriz final de cumplimiento"
date: 2026-11-13
updated: 2026-11-24
related:
  - "[[MOC-SymbioLink]]"
  - "[[Product-Backlog]]"
  - "[[Sprint-01-identidad-planes-diseno-componentes]]"
  - "[[Sprint-02-fachada-publica-perfil-y-analitica]]"
  - "[[Sprint-03-cobro-suscripcion-y-capacidades-pro]]"
  - "[[Sprint-04-ciclo-de-vida-de-suscripcion-y-administracion]]"
  - "[[Sprint-05-personalizacion-estadisticas-y-cierre]]"
  - "[[MVP-Walking-Skeleton-Blueprint]]"
  - "[[Catalogo-Contratos-Endpoints-REST]]"
  - "[[Catalogo-Eventos-AMQP-RabbitMQ]]"
  - "[[ADR-015-ms-template-Arquitectura-Hexagonal-y-Outbox]]"
  - "[[ADR-016-ms-payments-Servicio-Aparte-Checkout-Alojado-y-Webhook]]"
  - "[[ADR-017-Revocacion-de-Sesiones-por-Cuenta-en-Redis]]"
  - "[[ADR-018-Plan-ULTRA-Disenos-Propios-Catalogo-de-Fuentes-y-Bloqueo-de-Tarjetas]]"
---

# 📊 Matriz Final de Cumplimiento: Plataforma de Enlaces Personales (SymbioLink)

Corte final de cierre de proyecto (**2026-11-24**) tras completar Sprints `00` a `05`, integrar las mejoras **v2 (`ADR-018`)** y el rediseño **HYBRID Warm Light v4.2** (PR #81 + rama de cierre `feat/ui-v4-2-polish-and-closure`).

Estados: **Hecho** (implementado con pruebas unitarias/arquitectura/build verificadas en código; la ejecución E2E con Docker Compose/Testcontainers se detalla según disponibilidad de Docker Desktop en el host).

## 🧮 1. Resumen Ejecutivo

| Bloque del enunciado académico | Hecho | Parcial | Pendiente |
| :--- | :---: | :---: | :---: |
| Funcionalidades esperadas (13) | **13** | 0 | 0 |
| Criterios técnicos obligatorios (6) | **6** | 0 | 0 |
| Microservicios sugeridos (5 principales + 4 complementarios = 9 apps) | **9** | 0 | 0 |

---

## ✅ 2. Funcionalidades Esperadas (13 / 13 Hecho)

### Perfil, personalización y contenido

| # | Requisito del enunciado | Estado | Evidencia en el código, pruebas y Vault |
| :-: | :--- | :--- | :--- |
| 1 | Registro e inicio de sesión | **Hecho** | `ms-identity`: `POST /api/v1/auth/register` (Argon2id + Outbox `identity.user.registered`), `/login` (RS256 JWT + refresh rotativo + bloqueo `423`), `/refresh`, `/logout` (JTI blacklist en Redis). Suite `ms-identity` (`174/174`), runner Sprint 01 (`10/10`) y Playwright `sprint-01-onboarding.e2e.spec.ts` (`5/5`). |
| 2 | Nombre de usuario único y página pública | **Hecho** | `ms-profile`: `POST /api/v1/profiles/:id/claim-username` (unicidad `uk_profiles_username`), `GET /api/v1/public/profiles/:username`. `web-client`: ruta SSR `/:username` (`RenderMode.Server`) con `TransferState`, OpenGraph y JSON-LD (`ProfilePage`/`Person`). Runner Sprint 02/03 y Playwright `sprint-02` / `sprint-03` / `sprint-05`. |
| 3 | Foto, nombre, descripción y redes sociales | **Hecho** | `ms-media`: `POST /api/v1/media/upload` (Magic Numbers `2048 B`, SHA-256 deduplicado `200`/`201`, WebP Pillow, MinIO privado + URL estable `/api/v1/media/files/...`). `ms-profile`: `AvatarUrl` VO (`https://` o `/api/v1/media/files/...`), `PATCH /details`, `PATCH /avatar`, `GET`/`PUT /api/v1/profiles/:id/social-links` (`SOCIALS_GROUP`, máx. `8`, `https://`). `web-client`: `ProfileDetailsFormComponent`, `SocialLinksEditorComponent`, SSR sin fallbacks demo. |
| 4 | Creación, edición, orden y activación de enlaces | **Hecho** | `ms-profile`: CRUD completo `/api/v1/profiles/:id/links`, activar/desactivar, reordenar, programación `PATCH …/schedule`, catálogo `link_sources`, cuota pesimista y anti-IDOR `(id, accountId)`. `web-client`: `/dashboard` con layout 2 columnas + `LiveDevicePreview` sticky en `LINKS`, copiar URL pública y precarga de fechas programadas al editar. |
| 5 | Bloques de texto, imagen o contacto (extensión) | **Hecho** | Patrón **Composite** en `ms-profile` (`ContentBlock` → `LeafContentBlock`, `ContainerContentBlock`, `LINK`, `HEADER`, `SOCIALS_GROUP`, `MEDIA_EMBED`, `CONTACT`, `DIVIDER`), `ContentBlockConfigValidator`, CRUD+reorder completo en `/api/v1/profiles/:id/blocks` y exposición en `GET /api/v1/public/profiles/:username`. `web-client`: `ContentBlocksEditorComponent` (subida de imágenes vía `ms-media`), `LiveDevicePreviewComponent` y `CompositeBlockRendererComponent`. |

### Administración y seguimiento

| # | Requisito del enunciado | Estado | Evidencia en el código, pruebas y Vault |
| :-: | :--- | :--- | :--- |
| 6 | Panel privado para administrar el perfil | **Hecho** | `web-client`: `/dashboard` (CSR `RenderMode.Client`, `authGuard`, `noindex`), creación multi-perfil `1:N` (`CreateProfileModalComponent`), pestañas **Árbol de enlaces**, **Bloques de contenido**, **Catálogo de temas**, **Diseño Canva** (`custom_templates`; bloqueado en `BASICO`, editable solo con cuota de diseños propios de `PRO`/`ULTRA`) y **Perfil y redes** (sub-secciones `Todo`/`Identidad`/`Redes sociales`/`Visibilidad y marca` con `isDirty` + edición inline preservando `item.id`), más `/dashboard/stats` con sidebar unificado y `/admin`. |
| 7 | Visitas al perfil y clics por enlace | **Hecho** | `ms-analytics`: `POST /api/v1/analytics/visits` desacoplado de BD vía RabbitMQ (`analytics.profile.visited` -> `analytics.visits.queue`, responde `202 { status: 'QUEUED' }`, consumidor Inbox idempotente) + `GET /api/v1/go/:id` (`302` desde `ms-profile` unificado `LINK`/`SOCIAL` según `ADR-018` + Outbox `analytics.link.clicked` -> `analytics.clicks.queue`). Deuda técnica **DT-01** saldada. |
| 8 | Enlaces más utilizados y resumen por período | **Hecho** | `ms-analytics`: `GET /api/v1/analytics/profiles/:id/dashboard?from=YYYY-MM-DD&to=YYYY-MM-DD` (defecto `7`d UTC, máx. `90`d), proyección `analytics_cqrs.account_entitlements` vía `plan.entitlements.changed` y bloqueo en servidor `403 ERR_ANALYTICS_PERIOD_RESTRICTED_403` para `BASICO` (`T-05.S2`). `web-client`: `/dashboard/stats` abre `QuotaUpgradeModalComponent` ante `403` de periodo y comparte el sidebar Obsidian del estudio. |
| 9 | Rol administrador para usuarios, templates y niveles | **Hecho** | `ROLE_ADMIN` validado por Gateway y microservicios. Consola `/admin` (`adminRoleGuard`, 5 pestañas + logout): **Catálogo de Templates** (`GET /api/v1/admin/templates`, crear/editar `PATCH /api/v1/admin/templates/:id`, publicar/desactivar en `ms-template` con reset automático en `ms-profile`), **Moderación de Cuentas** (`GET /admin/users?q=&status=`, suspender/reactivar con blacklist Redis [[ADR-017-Revocacion-de-Sesiones-por-Cuenta-en-Redis|ADR-017]] y asignación directa de plan `PATCH /admin/plans/accounts/:accountId`), **Límites de Niveles** (`PATCH /api/v1/admin/plans/:tier/limits` en `ms-plan`), **Pagos y Tarjetas Bloqueadas** (`/api/v1/admin/payments/**` HMAC) y **Fuentes de Enlace** (`/api/v1/admin/link-sources`). |
| 10 | La página pública funciona sin iniciar sesión | **Hecho** | Ruta SSR `/:username` sin guard; `GET /api/v1/public/profiles/:username` diferencia `404 ERR_PROFILE_NOT_FOUND_404` ("Perfil no encontrado") de `410 ERR_PROFILE_SUSPENDED_410` ("Este perfil digital ya no se encuentra disponible", `X-Robots-Tag: noindex, nofollow`, sin fuga de datos), muestra fila táctil de iconos sociales bajo la bio, destaque del enlace principal, botón compartir y resuelve templates personalizados en `TransferState` SSR sin parpadeo. |

### Templates y niveles de acceso

| # | Requisito del enunciado | Estado | Evidencia en el código, pruebas y Vault |
| :-: | :--- | :--- | :--- |
| 11 | Varios diseños con previsualización y selección | **Hecho** | `ms-template` (`symbiolink_template_db`, MongoDB `$jsonSchema`, 8 temas fundacionales incl. `minimal`, `dark`, `creator`, `professional` + diseños propios Canva `PRO`/`ULTRA`). Lectura pública `GET /api/v1/templates` (`T-05.4`), filtros combinados (`ThemeFilterBarComponent`), botón `Probar` de vista previa efímera sin mutación y `ThemeEngineService` (`T-05.7`). |
| 12 | Diseños restringidos por nivel | **Hecho** | `T-05.2`: tabla proyectada `profile_core.template_policies` en `ms-profile` sincronizada por `template.policy.changed` / `template.deactivated` con control de versión, sin listas estáticas. Bloqueo `403 ERR_TEMPLATE_SELECTION_REJECTED_403` para `BASICO` en temas `isPremium=true` y modal contextual en UI. |
| 13 | Al menos dos niveles de acceso (sin cobro real) | **Hecho** | `ms-plan` + `ms-payment`: 3 niveles (`BASICO` \$0.00 / `PRO` \$9.99 / `ULTRA` \$29.99, ver [[ADR-018-Plan-ULTRA-Disenos-Propios-Catalogo-de-Fuentes-y-Bloqueo-de-Tarjetas|ADR-018]]) con Strategy Pattern, cuotas propagadas vía `plan.entitlements.changed`, checkout **simulado** (`MockPaymentGateway` + `/dashboard/payments/mock-checkout` con bloqueo HMAC de tarjetas de prueba), `PAST_DUE` con 7d de gracia, cancelación a fin de ciclo, expiración automática y reembolso 100 % / prorrateado. Verificado en Sprints 01, 03, 04 y 05 + Playwright. |

---

## 🏛️ 3. Criterios Técnicos Obligatorios (6 / 6 Hecho)

| Criterio | Estado | Evidencia verificada |
| :--- | :--- | :--- |
| **API Gateway como único punto de entrada** | **Hecho** | `symbiolink-api-gateway` (NestJS, puerto `3000`): proxy reverso sin dependencias AMQP, CORS whitelist, Rate Limiting en Redis (`ratelimit:*` global y por IP en visitas), Blacklist Redis `jti` + cuenta (`ADR-017`), `ProblemDetailsFilter` RFC 9457, `129` tests unit + `27` e2e. |
| **DDD (Entidades, VOs, Agregados)** | **Hecho** | Ricos en invariantes sin frameworks en `domain/`: `Account`/`Email`/`RefreshSession` (`ms-identity`), `Profile`/`ProfileLink`/`ContentBlock`/`SocialLink`/`TemplatePolicy` (`ms-profile`), `Payment` (`ms-payment`), `Subscription`/`PlanTierLimits`/`QuotaLimit` (`ms-plan`), `MediaAsset` (`ms-media`), `Template`/`TemplateId` (`ms-template`), `UtcDateRange` (`ms-analytics`). |
| **Arquitectura Limpia / Hexagonal** | **Hecho** | Separación `domain` / `application` / `infrastructure` / `presentation` verificada por **tests automáticos de arquitectura** en los 7 backend services: ArchUnit (`ms-identity`, `ms-profile`, `ms-payment`), AST import checks (`ms-plan`, `ms-media`) y vitest specs (`ms-template`: `architecture.spec.ts`, `ms-analytics`: `layer-dependencies.spec.ts` `T-05.9`). |
| **CQRS donde corresponda** | **Hecho** | `ms-analytics`: separación de comando de ingesta (`raw_visits`, `raw_link_clicks`, actualización de rollups en `analytics_cqrs`) respecto a consultas `O(rango)` sobre `daily_profile_rollups` / `daily_link_rollups`. |
| **Eventos para hechos relevantes** | **Hecho** | RabbitMQ Topic `symbiolink.events.topic` + DLX `symbiolink.events.dlx` (`infra/rabbitmq/definitions.json`): `identity.user.registered`, `identity.user.suspended`, `identity.user.reactivated`, `profile.created`, `analytics.link.clicked`, `payment.succeeded`, `payment.failed`, `payment.refunded`, `plan.entitlements.changed`, `template.policy.changed`, `template.deactivated`. Outbox transaccional + Inbox idempotente con `DLQ = 0`. |
| **Patrones de diseño justificados** | **Hecho** | **Strategy** (`ms-plan`: estrategias de derechos `BASICO`/`PRO`/`ULTRA`, `ADR-007`/`ADR-018`), **State** (`ms-profile`: ciclo `PENDING`/`ACTIVE`/`SUSPENDED`; `ms-payment`: máquina `PENDING`/`SUCCEEDED`/`FAILED`/`EXPIRED`/`REFUNDED`, `ADR-016`), **Composite** (`ms-profile`: árbol de `ContentBlock`, incl. `SOCIALS_GROUP`), **Builder** y **Prototype** (`ms-template`: `DesignTokensBuilder` y `cloneWith`, `ADR-015`), **Transactional Outbox / Idempotent Inbox** (`identity`/`profile`/`plan`/`payment`/`template`/`analytics`), **Chain of Responsibility** (`api-gateway` + `rfc9457Error` Angular), **Facade & Smart/Dumb Signals** (`web-client`: `WorkspaceFacadeService`, `ADR-006`). |

---

## 🧩 4. Microservicios y Clientes del Ecosistema (9 / 9 Hecho)

| Servicio | Tecnología y Persistencia | Puerto | Responsabilidad principal |
| :--- | :--- | :---: | :--- |
| `symbiolink-web-client` | Angular 22+ SSR (`/:username`) + CSR (`/dashboard`, `/stats`, `/admin`) | `4200`/`4000` | Interfaz SSR SEO + estudio Signals + proxy `/api/*` preservando `content-length`. |
| `symbiolink-api-gateway` | NestJS + Redis 7.4 | `3000` | Perímetro Zero-Trust, JWT RS256, JTI/cuenta blacklist, CORS y proxy inverso. |
| `symbiolink-ms-identity` | Java 27 + Spring Boot 4 + NeonDB (`identity_core`/`infra`) | `8081` | Cuentas Argon2id, RS256, rotación refresh, bloqueo `423`, moderación admin y Outbox. |
| `symbiolink-ms-profile` | Java 27 + Spring Boot 4 + NeonDB (`profile_core`/`infra`) | `8082` | Perfiles multi-marca `1:N`, links, Composite `ContentBlock`, `SOCIALS_GROUP`, `template_policies`, `/go/:linkId` y anti-IDOR. |
| `symbiolink-ms-payment` | Java 27 + Spring Boot 4 (Gradle) + NeonDB (`payments_core`/`infra`) | `8083` | Checkout simulado idempotente, mock-outcome, bloqueo HMAC de tarjetas de prueba, webhook HMAC, expiración y reembolsos `100 %`/prorrateados (`30d`/`365d`). |
| `symbiolink-ms-plan` | Python 3.12 + Django Clean + NeonDB (`plan_core`/`infra`) | `8000` | Catálogo `GET /api/v1/plans`, Strategy de derechos (`BASICO`/`PRO`/`ULTRA`), asignación admin, lectura por lotes del plan de varias cuentas (`GET /admin/plans/accounts?ids=`), `PAST_DUE`, cancelación y `PATCH /admin/plans/:tier/limits`. |
| `symbiolink-ms-media` | Python 3.12 + Django Clean + NeonDB (`media_core`/`infra`) + MinIO S3 | `8001` | Validación por Magic Numbers, SHA-256 deduplicado, Pillow WebP, ruta pública `/api/v1/media/files/...` y descarga firmada `900s`. |
| `symbiolink-ms-template` | NestJS + MongoDB 7/Atlas (`$jsonSchema` + TTL outbox) | `3001` | Catálogo público/admin (`GET`/`POST`/`PATCH`), transacciones multi-doc y eventos de política/desactivación. |
| `symbiolink-ms-analytics` | NestJS 4 capas + NeonDB (`analytics_raw`/`cqrs`/`infra`) | `3002` | Visitas `202` por RabbitMQ (`analytics.visits.queue`), clics `analytics.link.clicked`, ventana UTC por plan y rollups `O(rango)`. |

---

## 🎤 5. Guion de Defensa y Demostración Académica

### 5.1. Por qué existe `ms-payment` frente al requisito "sin cobro real"
El enunciado establece que *no existirá un proceso de pago real*. Por eso `ms-payment` opera **exclusivamente** con una pasarela simulada (`MockPaymentGatewayAdapter`, ADR-016): no existen cargos con tarjeta, SDK bancarios ni flujo monetario real. Su función es demostrar ingeniería de microservicios orientada a eventos (máquina de estados finitos, llaves de idempotencia, webhooks firmados, ventana de reembolso/prorrateo y consistencia eventual vía Transactional Outbox hacia `ms-plan` y `ms-profile`).

### 5.2. Secuencia de demo recomendada (7–10 minutos) sobre Docker Compose local
1. **Topología y Zero-Trust:** mostrar `docker compose ps` (`only 3000/4200 exposed`, demás servicios aislados en `internal-tier`), `/:username` anónimo en SSR con metadatos OpenGraph/JSON-LD y `401` al visitar `/dashboard` sin sesión.
2. **Onboarding & Personalización (`US-03`..`US-15c`):** registrar creador en `/auth` -> ver plan `BASICO` aprovisionado por evento -> editar perfil y subir avatar PNG convertido a `.webp` en MinIO (`201` y `200` deduplicado) -> añadir y reordenar enlaces + redes sociales HTTPS -> comprobar actualización inmediata e índices `target="_blank" rel="noopener noreferrer"` + `mainEntity.sameAs` en `/:username`.
3. **Catálogo de Templates & Paywall (`US-15b`, `US-10`..`US-12`):** aplicar tema gratuito (`dark`) en `BASICO`, intentar tema `creator` (`PRO`) viendo bloqueo `403` y modal de upgrade -> pasar por `/dashboard/payments/mock-checkout` (`SUCCEEDED`) -> activar ocultamiento de marca, enlace programado, tema `creator` y ver reflejo en `/:username`.
4. **Analíticas CQRS & Redirección (`US-14`):** abrir `/:username` como visitante anónimo, hacer clic en `/go/:linkId` (`302`), entrar a `/dashboard/stats` y mostrar la serie diaria UTC y ranking de clics `topLinks`.
5. **Consola Admin & Ciclo de Vida (`US-16`, `US-17`, `T-04.11`):** ingresar con `ROLE_ADMIN` en `/admin` -> ajustar límites de nivel (`Límites de Niveles`), moderar una cuenta o desactivar un template dinámico observando el reseteo automático a `minimal` en `ms-profile` sin tocar código.

---

## 🔗 Navegación
- [[MOC-SymbioLink]] · [[Product-Backlog]] · [[Sprint-04-ciclo-de-vida-de-suscripcion-y-administracion]] · [[Sprint-05-personalizacion-estadisticas-y-cierre]] · [[Topologia-Sistemas-SymbioLink.canvas|Topología de 9 Servicios]] · [[Catalogo-Contratos-Endpoints-REST]] · [[Catalogo-Eventos-AMQP-RabbitMQ]]
