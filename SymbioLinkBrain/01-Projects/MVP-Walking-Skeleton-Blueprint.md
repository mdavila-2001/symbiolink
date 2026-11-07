---
title: "Blueprint Maestro de Ejecución: MVP Walking Skeleton (SymbioLink)"
type: project
status: active
tags:
  - project/walking-skeleton
  - project/mvp
  - architecture/soa
  - system/symbiolink
aliases:
  - "MVP Walking Skeleton Blueprint"
  - "Guía Maestra de Alineación MVP"
  - "Walking Skeleton Guide"
date: 2026-10-16
updated: 2026-10-16
related:
  - "[[MOC-SymbioLink]]"
  - "[[00-constitucion-arquitecto]]"
  - "[[Catalogo-Contratos-Endpoints-REST]]"
  - "[[Catalogo-Eventos-AMQP-RabbitMQ]]"
  - "[[Especificacion-DDL-Bases-de-Datos]]"
  - "[[Product-Backlog]]"
---

# 🚀 Blueprint Maestro de Ejecución: MVP Walking Skeleton (SymbioLink)

Este documento constituye la **guía maestra de alineación técnica y arquitectónica** para todo el equipo de ingeniería, arquitectos de software, tech leads y agentes automatizados. Su objetivo es asegurar que todos los miembros compartan la misma visión, respeten las restricciones tecnológicas inquebrantables y ejecuten de forma coordinada el **Walking Skeleton** de **SymbioLink** (LinkHub).

> [!IMPORTANT]
> **Definición de Walking Skeleton:** Una implementación delgada de extremo a extremo que conecta todas las capas arquitectónicas reales (Frontend Web -> API Gateway -> Microservicios Core -> Broker de Eventos AMQP -> Bases de Datos Relacionales y NoSQL -> Almacenamiento de Objetos S3). No es un mock ni un prototipo desechable; es la columna vertebral de producción del sistema con cero deuda técnica inicial.

---

## 🏛️ 1. Visión y Objetivos del MVP

SymbioLink es una plataforma distribuida de enlaces personales, identidad digital y presencia web (estilo Linktree) de grado empresarial, fundamentada en:
1. **Desacople Transaccional Basado en Eventos:** Patrón **Transactional Outbox** para publicación confiable y **Idempotent Inbox** para consumo seguro de eventos.
2. **Seguridad Zero-Trust y Anti-IDOR:** Aislamiento perimetral estricto en redes internas, tokens JWT con revocación instantánea vía Redis (`jti`), y validación obligatoria de la tupla `(id, accountId)` en toda lectura y mutación de perfiles.
3. **Escalabilidad y Rendimiento Políglota:** Uso de Virtual Threads en Java 27, procesamiento binario eficiente en Python 3.14 con Pillow/MinIO, reactividad no bloqueante en NestJS 11 y SSR híbrido en Angular con Signals.

---

## 💻 2. Stack Tecnológico Exacto y Reglas de Compatibilidad

| Servicio | Ruta en Monorepo | Stack y Versión Exacta | Directivas Críticas de Implementación |
| :--- | :--- | :--- | :--- |
| **`web-client`** | `apps/symbiolink-web-client` | Angular (v19/v20+) + Signals + SSR Híbrido + TailwindCSS | 100% Standalone Components; `ChangeDetectionStrategy.OnPush`; reactividad con `signal`, `computed`, `input.required`, `output`. **SSR (`@angular/ssr`)** en `/:username` con OpenGraph y JSON-LD; **CSR puro** con `noindex` en `/auth/**` y `/dashboard/**`. |
| **`api-gateway`** | `apps/symbiolink-api-gateway` | NestJS 11+ + TypeScript 5.8+ Estricto | Express v5: Rutas comodín con nombre obligatorio (`/*path`). Redis Rate Limiting (60 req/min por IP) + JTI Blacklist Guard. Inyección de headers limpios `X-Account-Id` y `X-User-Role`. CERO conexión a RabbitMQ. |
| **`ms-identity`** | `apps/symbiolink-ms-identity` | Java 27 + Spring Boot 4.x | Exclusivamente `jakarta.*` (Jakarta EE 11). Virtual Threads nativos (`spring.threads.virtual.enabled: true`). Java `record` inmutables. Jackson 3.x / `JsonMapper`. CERO JPA/Spring en `domain/`. |
| **`ms-profile`** | `apps/symbiolink-ms-profile` | Java 27 + Spring Boot 4.x | Arquitectura Hexagonal pura. Patrones Aggregate Root, Composite (Links y ContentBlocks) y State. Bloqueo pesimista `PESSIMISTIC_WRITE` al validar cuotas. Anti-IDOR estricto. |
| **`ms-plan`** | `apps/symbiolink-ms-plan` | Python 3.14 + Django 5.2+/6.x + DRF | Driver `psycopg[binary]` v3 (prohibido `psycopg2`). Tipado estricto `mypy --strict`. Dominio con `@dataclass(frozen=True, slots=True)`. Patrón Strategy para planes (`BasicPlanStrategy` vs `ProPlanStrategy`). Django Admin para gestión operativa. |
| **`ms-media`** | `apps/symbiolink-ms-media` | Python 3.14 + Django + MinIO SDK | Validación binaria con `python-magic` (MIME real: JPEG, PNG, WebP). Deduplicación por `hashlib.sha256` en chunks de 64KB. Conversión a WebP con Pillow. Context managers (`with`) para evitar fugas de memoria. |
| **`ms-template`** | `apps/symbiolink-ms-template` | NestJS 11+ + Mongoose | MongoDB Atlas: Transacciones multi-documento con `session.withTransaction()` y cierre en `finally { await session.endSession(); }`. Validación estricta BSON con `$jsonSchema`. Purga TTL (7 días) en `template_outbox`. |
| **`ms-analytics`** | `apps/symbiolink-ms-analytics` | NestJS 11+ + NeonDB PostgreSQL | Ingesta no bloqueante `202 Accepted` para tracking de visitas y clics. Mapeo CQRS 1:N cuenta-perfil. Tablas de rollup diario agregadas para lecturas O(1) desde el dashboard. |

---

## 📐 3. Reglas Arquitectónicas Inquebrantables

### 3.1. Clean Architecture y Concentricidad
- **4 Capas Estrictas:**
  1. `domain/`: Entidades puras, Value Objects, Domain Events y Ports (interfaces). Cero dependencias externas o frameworks.
  2. `application/`: Casos de uso, Commands, Queries, Handlers.
  3. `infrastructure/`: Adaptadores de base de datos, clientes HTTP, Outbox Relay, adaptadores AMQP y almacenamiento MinIO.
  4. `presentation/`: Controladores REST, DTOs de transporte y Consumers de colas AMQP.

### 3.2. Heurísticas de Clean Code (Robert C. Martin)
- **Longitud y Argumentos:** Funciones <= 20 líneas de código, máximo 3 argumentos.
- **Prohibición de Flag Arguments:** Prohibido pasar argumentos booleanos a métodos (`activateLink()` y `deactivateLink()`, nunca `setLinkActive(boolean)`).
- **CQS (Command-Query Separation):** Los métodos que mutan estado no retornan datos de consulta; las consultas son libres de efectos secundarios.
- **Cero Nulls:** Manejo de ausencia mediante `Optional<T>` en Java, `None` tipado en Python, o el **Patrón de Caso Especial** / Listas vacías inmutables.
- **Ley de Demeter:** Prohibido el encadenamiento de llamadas (`a.getB().getC().doSomething()`).

### 3.3. Estándares Zero-Trust y Prevención de Fugas de Memoria
- **Aislamiento de Red:** En `docker-compose.yml`, solo `api-gateway` (puerto 8080/3000) y `web-client` (puerto 4200) mapean `ports:` al host. Todos los microservicios, bases de datos, RabbitMQ, Redis y MinIO utilizan `expose:` en la red interna `internal-tier`.
- **CORS Whitelist:** Orígenes permitidos leídos estrictamente desde `process.env.CORS_ALLOWED_ORIGINS`.
- **Gestión Determinística de Recursos:**
  - MongoDB: `try { ... } finally { await session.endSession(); }`.
  - Python: Context managers `with open(...)` y `with Image.open(...)`.
  - Angular: Operador `takeUntilDestroyed()` en observables y señales nativas.
- **Calidad SonarQube:** Rating 'A', cero warnings, cero magic numbers (constantes nombradas) y extracción de strings repetidos (S1192).

---

## 🗂️ 4. Estructura Oficial del Monorepo

```text
symbiolink/
├── infra/
│   ├── docker/
│   │   └── docker-compose.yml          # Topología de red interna y contenedores
│   ├── rabbitmq/
│   │   └── definitions.json            # VHost /symbiolink, exchanges, colas y bindings
│   ├── database/migrations/            # Scripts DDL independientes
│   │   ├── 01_symbiolink_identity_db.sql   # NeonDB: identity_core, identity_infra, extensions
│   │   ├── 02_symbiolink_profile_db.sql    # NeonDB: profile_core, profile_infra, extensions
│   │   ├── 03_symbiolink_plan_db.sql       # NeonDB: plan_core, plan_infra, extensions
│   │   ├── 04_symbiolink_media_db.sql      # NeonDB: media_core, media_infra, extensions
│   │   ├── 05_symbiolink_analytics_db.sql  # NeonDB: analytics_raw, analytics_cqrs, extensions
│   │   └── 06_symbiolink_template_mongo.js # MongoDB Atlas: $jsonSchema y template_outbox TTL
│   └── scripts/                        # Scripts de automatización y verificación
├── apps/
│   ├── symbiolink-api-gateway/         # NestJS 11 + Redis (Proxy, Rate Limiting, Auth Guard)
│   ├── symbiolink-ms-identity/         # Java 27 + Spring Boot 4 (Cuentas, Tokens, Outbox)
│   ├── symbiolink-ms-profile/          # Java 27 + Spring Boot 4 (Perfiles 1:N, Composite, Anti-IDOR)
│   ├── symbiolink-ms-plan/             # Python 3.14 + Django (Planes, Cuotas, Estrategias)
│   ├── symbiolink-ms-media/            # Python 3.14 + Django + MinIO (Validación Magic, WebP)
│   ├── symbiolink-ms-template/         # NestJS 11 + MongoDB (Catálogo de Temas, Tokens)
│   ├── symbiolink-ms-analytics/        # NestJS 11 + PostgreSQL (Ingesta 202, Rollups O(1))
│   └── symbiolink-web-client/          # Angular 20+ (SSR Público + Dashboard CSR + Signals)
├── packages/
│   ├── contracts/                      # Especificaciones OpenAPI / AsyncAPI formales
│   └── shared-types/                   # DTOs y tipos compartidos en TypeScript
└── SymbioLinkBrain/                    # Segundo Cerebro (Memoria Técnica en Obsidian)
```

---

## 🌊 5. Hoja de Ruta de Ejecución por Oleadas (5 Fases Secuenciales)

```mermaid
graph TD
    W1[Oleada 1: Infraestructura Zero-Trust, Schemas y API Gateway] --> W2[Oleada 2: Cimiento de Identidad y Licencias]
    W2 --> W3[Oleada 3: Catálogo de Templates y Aduana Multimedia]
    W3 --> W4[Oleada 4: Núcleo Multi-Perfil 1:N y Analíticas CQRS]
    W4 --> W5[Oleada 5: Frontend Angular SSR/CSR + Signals]
```

---

### 🌊 OLEADA 1: Infraestructura Zero-Trust, Esquemas de Base de Datos y API Gateway

#### Componentes & Entregables:
1. **Persistencia Relacional (PostgreSQL en NeonDB):**
   - 5 migraciones SQL en `infra/database/migrations/`:
     - Esquemas segmentados: `*_core`, `*_infra`, `extensions`.
     - Revocación de permisos sobre el esquema `public`.
     - Claves primarias generadas con `gen_random_uuid()` nativo.
2. **Persistencia de Documentos (MongoDB Atlas):**
   - `06_symbiolink_template_mongo.js`:
     - Reglas `$jsonSchema` para validar estructura de tokens de temas (colores hex, tipografías, border-radius).
     - Índices TTL (`expireAfterSeconds: 604800`) para la colección `template_outbox`.
     - Seed de los 4 temas fundacionales: `minimal` (Básico), `dark` (Básico), `creator` (Pro), `professional` (Pro).
3. **API Gateway (`apps/symbiolink-api-gateway`):**
   - Patrón **Chain of Responsibility**:
     - `CorsWhitelistMiddleware`: Lee `CORS_ALLOWED_ORIGINS` y rechaza orígenes sospechosos.
     - `RedisRateLimiterGuard`: Ventana deslizante fija de 60 peticiones/minuto por IP cliente.
     - `JwtAuthGuard`: Valida firma JWT asimétrica, consulta lista negra de `jti` en Redis y descarta peticiones revocadas.
     - Inyección de cabeceras internas sanitizadas: `X-Account-Id` y `X-User-Role`.
   - `ReverseProxyController`: Enrutamiento inverso transparente hacia los 6 microservicios internos mediante rutas nominales de Express v5 (`/*path`). CERO dependencias de RabbitMQ.

---

### 🌊 OLEADA 2: Cimiento de Identidad y Licencias (`ms-identity` + `ms-plan`)

```mermaid
sequenceDiagram
    autonumber
    actor User as Usuario Web
    participant Gateway as API Gateway
    participant Identity as MS Identity
    participant Outbox as Identity Outbox Relay
    participant Rabbit as RabbitMQ (Exchange)
    participant Plan as MS Plan (Inbox Consumer)

    User->>Gateway: POST /api/v1/auth/register
    Gateway->>Identity: Enruta petición con IP cliente
    Note over Identity: Transactional Outbox (Atomic)
    Identity->>Identity: Inserta Account en identity_core.accounts
    Identity->>Identity: Inserta UserRegisteredIntegrationEvent en outbox_messages
    Identity-->>Gateway: 201 Created (accountId, email)
    Gateway-->>User: 201 Created

    Outbox->>Identity: Lee mensajes no publicados (POLL / CDC)
    Outbox->>Rabbit: Publica a 'identity.user.registered'
    Rabbit->>Plan: Entrega en 'plan.user-registered.queue'
    Note over Plan: Idempotent Inbox (Atomic)
    Plan->>Plan: Valida event_id en plan_infra.inbox_events
    Plan->>Plan: Crea suscripción BASICO en plan_core.subscriptions
    Plan->>Plan: Inserta EntitlementsChangedIntegrationEvent en outbox
```

#### `apps/symbiolink-ms-identity` (Java 27 + Spring Boot 4):
- **Patrones GoF:** *Factory Method* para instanciación de cuentas válidas; *State* para el ciclo de vida de `AccountStatus` (`ACTIVE`, `SUSPENDED`, `LOCKED`).
- **Casos de Uso:**
  - `RegisterAccountUseCase`: Hash Argon2id, guardado de cuenta y evento `UserRegisteredIntegrationEvent` en Outbox dentro de la misma transacción `@Transactional`.
  - `LoginUseCase`: Verificación de credenciales, bloqueo por reintentos fallidos, emisión de JWT y refresh token rotativo.
  - `LogoutUseCase`: Inserción del identificador de token (`jti`) en la lista negra de Redis con TTL coincidente con la expiración del token.
- **Worker:** `IdentityOutboxRelayWorker` que lee la tabla de Outbox y publica en RabbitMQ de forma asíncrona y confiable.

#### `apps/symbiolink-ms-plan` (Python 3.14 + Django):
- **Patrones GoF:** *Strategy* (`BasicPlanStrategy` vs `ProPlanStrategy`) para computar límites y capacidades; *Adapter* para desacoplar el ORM de Django del dominio puro.
- **Consumidor Idempotente:** `ProvisionBasicPlanConsumer`:
  - Escucha la cola `plan.user-registered.queue`.
  - Verifica si `event_id` ya fue procesado en `plan_infra.inbox_events`.
  - Crea la suscripción con nivel `BASICO`:
    - `max_profiles`: 1
    - `max_active_links`: 5
    - `premium_templates`: False
    - `remove_branding`: False
    - `scheduled_links`: False
    - `advanced_analytics`: False
  - Emite `EntitlementsChangedIntegrationEvent` en `plan_infra.outbox_messages` dentro de un bloque atómico `transaction.atomic()`.
- **Endpoints:**
  - `GET /api/v1/plans/current`: Devuelve plan actual y cuotas vigentes.
  - `POST /api/v1/plans/upgrade`: Transiciona a `PRO` (`max_profiles: 10`, `max_active_links: 9999`, todas las banderas `True`) y emite evento de actualización de cuotas.
  - `POST /api/v1/plans/downgrade`: Regresa a `BASICO` y emite evento para cascada de ajuste.
- **Operación:** Configuración de `admin.py` para soporte y gobernanza de planes.

---

### 🌊 OLEADA 3: Catálogo de Templates y Aduana Multimedia (`ms-template` + `ms-media`)

#### `apps/symbiolink-ms-template` (NestJS 11 + MongoDB Atlas):
- **Patrones GoF:** *Builder* para ensamblado seguro de `ThemeTokens`; *Prototype* para clonación y derivación de configuraciones base.
- **Endpoints:**
  - `GET /api/v1/templates`: Listado del catálogo (filtros por tier gratuito/pro).
  - `GET /api/v1/templates/:id`: Detalle y tokens de diseño para renderizado SSR.
- **Transaccionalidad:** Modificaciones en plantillas y emisión de eventos de política (`TemplatePolicyChangedIntegrationEvent`) guardados en `template_outbox` mediante transacciones multi-documento de MongoDB (`session.withTransaction()`).

#### `apps/symbiolink-ms-media` (Python 3.14 + Django + MinIO):
- **Patrones GoF:** *Facade* (`ImageOptimizationFacade`) para orquestar inspección, hashing y compresión; *Adapter* (`MinioStorageAdapter`) para comunicación con la API S3.
- **Endpoint `POST /api/v1/media/upload`:**
  1. **Inspección Binaria (Magic Numbers):** Lee los primeros 2048 bytes con `python-magic` para verificar el tipo MIME real (`image/jpeg`, `image/png`, `image/webp`). Descarta archivos simulados por extensión.
  2. **Deduplicación:** Calcula hash `SHA-256` en bloques de 64KB. Si el hash ya existe en `media_core.media_assets`, devuelve la URL existente sin re-subir.
  3. **Optimización:** Transforma y optimiza la imagen a formato WebP (calidad 85) usando `Pillow`.
  4. **Almacenamiento S3:** Sube el binario resultante al bucket `symbiolink-media` en MinIO.
  5. **Persistencia:** Registra los metadatos en `media_core.media_assets`.

---

### 🌊 OLEADA 4: Núcleo del Dominio Multi-Perfil 1:N y Telemetría (`ms-profile` + `ms-analytics`)

```mermaid
graph LR
    subgraph MSProfile [MS Profile - Java 27 Hexagonal]
        Aggregate[Aggregate Root: Profile]
        Composite[Composite: Links & ContentBlocks]
        Policy[Policy: AdjustProfilesOnPlanDowngrade]
    end

    subgraph MSAnalytics [MS Analytics - NestJS 11]
        Ingestion[202 Accepted Click/Visit Ingest]
        Rollups[Daily Rollups O1 Queries]
    end

    Aggregate -->|Pessimistic Lock| EntitlementsProj[(entitlements_projections)]
    Ingestion -->|Atomic Upsert| DailyMetrics[(daily_profile_metrics)]
```

#### `apps/symbiolink-ms-profile` (Java 27 + Spring Boot 4):
- **Patrones GoF y DDD:**
  - *Aggregate Root*: `Profile` controla la consistencia de sus enlaces y bloques.
  - *Composite Pattern*: `ContentBlock` base con implementaciones compuestas: `TextBlock`, `ContactCardBlock`, `PromotionalImageBlock` y enlaces directos (`Link`).
  - *State Pattern*: `PENDING` -> `ACTIVE` -> `SUSPENDED`.
- **Consumidores Inbox Idempotentes:**
  - `EntitlementsChangedIntegrationEvent`: Actualiza `profile_core.entitlements_projections` sólo si `event.version > current.version`.
  - `TemplatePolicyChangedIntegrationEvent`: Actualiza `profile_core.template_policy_projections`.
  - **Política de Downgrade (`AdjustProfilesOnPlanDowngradePolicy`):** Cuando una cuenta baja a `BASICO`:
    - Conserva activos únicamente los primeros 5 enlaces ordenados por `sortOrder` (desactiva los restantes).
    - Si el tema era Pro, lo restablece a `minimal`.
    - Elimina ventanas de programación (`scheduledFrom` / `scheduledTo`).
    - Forza `hideBranding = false`.
- **Casos de Uso & Endpoints (Anti-IDOR estricto con tupla `(id, accountId)`):**
  - `POST /api/v1/profiles` (`CreateProfileUseCase`): Adquiere bloqueo `PESSIMISTIC_WRITE` sobre la proyección de derechos, verifica `currentProfilesCount < quota.maxProfiles()`, reserva `username` y emite `ProfileCreatedIntegrationEvent`.
  - `PATCH /api/v1/profiles/:id` (`UpdateProfileUseCase`): Actualiza bio, avatar y template (validando permisos de template Pro).
  - `POST /api/v1/profiles/:id/links` (`CreateLinkUseCase`): Valida límite de enlaces activos contra cuota.
  - `PATCH /api/v1/profiles/:id/links/:linkId/activate` y `.../deactivate`: Métodos semánticos sin flags booleanos.
  - `PUT /api/v1/profiles/:id/links/reorder`: Actualiza posiciones secuenciales.
  - `DELETE /api/v1/profiles/:id/links/:linkId`: Eliminación lógica/física segura.
  - `GET /api/v1/public/profiles/:username` (`GetPublicProfileUseCase`): Consulta de perfil público filtrando enlaces vigentes por fecha de programación, disparando de fondo el evento `ProfileVisitedIntegrationEvent`.

#### `apps/symbiolink-ms-analytics` (NestJS 11 + PostgreSQL):
- **Consumidor Inbox:** `ProfileCreatedIntegrationEvent` puebla la tabla `analytics_cqrs.account_profile_mappings` para autorizar lecturas del dashboard.
- **Endpoint Público `POST /api/v1/analytics/click`:** Publica `LinkClickedIntegrationEvent` en RabbitMQ y retorna de inmediato `202 Accepted` sin bloquear al usuario.
- **Consumidores de Métricas:** Insertan eventos crudos en `analytics_raw` y ejecutan un `UPSERT` atómico sobre `daily_profile_metrics` y `daily_link_metrics`.
- **Endpoint Privado `GET /api/v1/analytics/profiles/:id/summary`:** Valida propiedad en el mapeo y retorna visitas totales, clics, tasa CTR y enlaces más visitados en tiempo $O(1)$.

---

### 🌊 OLEADA 5: Frontend Web Angular (Smart/Dumb Components, SSR SEO y Dashboard CSR)

```mermaid
graph TD
    subgraph PublicModule [Zona A: Módulo Público SSR]
        SSRContainer[PublicProfilePageContainer - Smart]
        CardDumb[PublicProfileCardComponent - Dumb OnPush]
        LinkDumb[PublicLinkButtonComponent - Dumb OnPush]
        BlockDumb[ContentBlockCompositeComponent - Dumb OnPush]
        SSRContainer --> CardDumb
        SSRContainer --> LinkDumb
        SSRContainer --> BlockDumb
    end

    subgraph DashboardModule [Zona B: Workspace & Dashboard CSR]
        WorkspaceShell[WorkspaceShellContainer - Mediator Smart]
        Switcher[ProfileSwitcherComponent]
        Studio[LinkStudioContainer]
        Themes[TemplateSelectorComponent]
        Preview[MobileLivePreviewComponent]
        UpgradeModal[ContextualUpgradeModalComponent]
        WorkspaceShell --> Switcher
        WorkspaceShell --> Studio
        WorkspaceShell --> Themes
        WorkspaceShell --> Preview
        WorkspaceShell --> UpgradeModal
    end
```

#### Arquitectura de Componentes en `apps/symbiolink-web-client`:

1. **Módulo Público SSR (`/:username`) - Zona A:**
   - `PublicProfilePageContainer` (*Smart Component*):
     - Resuelve datos del perfil y `TemplateDTO` vía Server-Side Rendering.
     - Inyecta etiquetas SEO dinámicas: `<title>`, `<meta property="og:title">`, `<meta property="og:description">`, `<meta property="og:image">` y estructura JSON-LD Schema.org.
     - Aplica las variables CSS del objeto `ThemeTokens` seleccionado (`minimal`, `dark`, `creator`, `professional`).
     - Emite el beacon de visita de manera asíncrona.
   - `PublicProfileCardComponent`, `PublicLinkButtonComponent`, `ContentBlockCompositeComponent` (*Dumb Components*):
     - Declarados con `ChangeDetectionStrategy.OnPush`.
     - Utilizan `input.required` y emiten `output` limpios sin dependencias directas de servicios HTTP.
     - Interceptan el clic para telemetría antes de la redirección.

2. **Módulo de Autenticación (`/auth/login`, `/auth/register`) - Zona B:**
   - Formularios reactivos fuertemente tipados.
   - Redirección fluida al panel privado y manejo de sesión JWT con refresco transparente.

3. **Módulo Workspace & Estudio de Enlaces (`/dashboard`) - Zona B (CSR Puro con `noindex`):**
   - `WorkspaceShellContainer` (*Smart Component - Patrón Mediator*):
     - Orquesta el estado global de la sesión y coordina los subcomponentes mediante Signals reactivas.
   - `ProfileSwitcherComponent`: Selector multi-perfil (soporte de la relación 1:N perfiles por cuenta).
   - `LinkStudioContainer`: CRUD visual de enlaces con ordenamiento interactivo y botones de activación semánticos.
   - `TemplateSelectorComponent`: Selector visual de plantillas con distintivo visual en temas `PRO`.
   - `PlanSimulatorCardComponent`: Panel de prueba para alternar instantáneamente entre suscripción `BÁSICO` y `PRO`.
   - `AnalyticsSummaryCardComponent`: Tarjetas de telemetría (visitas, clics y CTR) alimentadas por rollups O(1).
   - `MobileLivePreviewComponent`: Visualizador de smartphone en tiempo real reflejando cambios de enlaces y estilos.
   - `ContextualUpgradeModalComponent`: Modal de venta contextual que se dispara automáticamente ante respuestas `403 Forbidden` del backend:
     - `LinkLimitReached` (al intentar crear un 6to enlace en plan Básico).
     - `ProfileLimitReached` (al intentar crear un 2do perfil en plan Básico).
     - `TemplateSelectionRejected` (al intentar elegir un tema Pro en plan Básico).

---

## 🧪 6. Protocolo de Pruebas F.I.R.S.T. y Criterios de Aceptación

Todas las pruebas del Walking Skeleton deben ser **F.I.R.S.T.** (Fast, Independent, Repeatable, Self-validating, Timely) y estructurarse bajo el patrón **Given-When-Then**:

```mermaid
graph LR
    Given[GIVEN: Estado inicial y dependencias preparadas] --> When[WHEN: Ejecución de un único comando o acción]
    When --> Then[THEN: Aserción estricta de efectos y estado resultante]
```

### Matriz de Casos de Prueba Unitarios Obligatorios:

| Microservicio | Caso de Prueba | Escenario de Validación (Given - When - Then) | Criterio de Éxito |
| :--- | :--- | :--- | :--- |
| **`ms-identity`** | `shouldRegisterAccountAndPublishOutbox` | Dado un email nuevo y contraseña válida, cuando se ejecuta `RegisterAccount`, debe persistirse la cuenta y crearse el evento en `outbox_messages` dentro de la misma transacción. | Evento presente con estado `PENDING_RELAY`. |
| **`ms-identity`** | `shouldRejectDuplicateEmail` | Dado un email previamente registrado, cuando se intenta registrar de nuevo, debe rechazarse con excepción de dominio. | Código RFC 9457 `409 Conflict`. |
| **`ms-identity`** | `shouldLoginAndIssueTokens` | Dadas credenciales correctas, cuando se ejecuta el login, emite JWT válido y refresh token. | HTTP `200 OK` con tokens firmados. |
| **`ms-plan`** | `shouldProvisionBasicPlanIdempotently` | Dado un evento `UserRegistered`, cuando el consumidor lo procesa dos veces, la segunda invocación se ignora. | Suscripción única en base de datos. |
| **`ms-plan`** | `shouldUpgradeAndDowngradeTiers` | Dada una suscripción básica, cuando se ejecuta upgrade y downgrade, las cuotas y eventos Outbox se emiten acordemente. | Evento `EntitlementsChanged` generado con versión incremental. |
| **`ms-profile`** | `shouldBlockSixthActiveLinkOnBasicPlan` | Dado un perfil en plan Básico con 5 enlaces activos, cuando se intenta activar un sexto, se bloquea la operación. | Lanza excepción `LinkLimitReachedException` (HTTP 403). |
| **`ms-profile`** | `shouldRejectPremiumTemplateOnBasicPlan` | Dado un plan Básico, cuando se asigna el template `creator` (Pro), la selección es rechazada. | Lanza excepción `TemplateSelectionRejectedException` (HTTP 403). |
| **`ms-profile`** | `shouldDowngradeProfileCascade` | Dado un perfil Pro con 8 enlaces y tema Pro, cuando se recibe evento de downgrade, mantiene activos sólo los primeros 5 y restablece tema a `minimal`. | Estado de enlaces y tema ajustados consistentemente. |
| **`ms-profile`** | `shouldEnforceAntiIdorProtection` | Dado un perfil perteneciente al usuario A, cuando el usuario B intenta mutar sus enlaces, se deniega el acceso. | HTTP `403 Forbidden` inmediato. |
| **`web-client`** | `shouldEnsureOnPushAndSemanticOutputs` | Dado cualquier Dumb Component, se valida estáticamente que implemente `OnPush`, carezca de inyección de `HttpClient` y emita eventos sin banderas booleanas. | Tests de componente Angular pasan sin fallos. |

---

## 🛠️ 7. Guía de Arranque y Verificación Rápida para Desarrolladores

Para levantar el entorno completo del Walking Skeleton en máquina local:

```bash
# 1. Levantar infraestructura compartida (RabbitMQ, Redis, MinIO)
docker compose -f infra/docker/docker-compose.yml up -d

# 2. Verificar que las bases de datos en NeonDB y MongoDB tengan aplicadas las migraciones de infra/database/migrations/

# 3. Iniciar el API Gateway (Puerto 3000 / 8080)
cd apps/symbiolink-api-gateway && npm install && npm run start:dev

# 4. Iniciar Microservicios Core Java (ms-identity: 8081, ms-profile: 8082)
cd apps/symbiolink-ms-identity && ./mvnw spring-boot:run
cd apps/symbiolink-ms-profile && ./mvnw spring-boot:run

# 5. Iniciar Microservicios Python Django (ms-plan: 8000, ms-media: 8001)
cd apps/symbiolink-ms-plan && python manage.py runserver 0.0.0.0:8000
cd apps/symbiolink-ms-media && python manage.py runserver 0.0.0.0:8001

# 6. Iniciar Microservicios NestJS (ms-template: 3001, ms-analytics: 3002)
cd apps/symbiolink-ms-template && npm install && npm run start:dev
cd apps/symbiolink-ms-analytics && npm install && npm run start:dev

# 7. Iniciar Cliente Web Angular (Puerto 4200)
cd apps/symbiolink-web-client && npm install && npm run start
```

---

## 🔗 Referencias Cruzadas en el Segundo Cerebro
- [[MOC-SymbioLink]]: Índice maestro de conocimiento del sistema.
- [[00-constitucion-arquitecto]]: Reglas globales de arquitectura y Clean Code.
- [[Catalogo-Contratos-Endpoints-REST]]: Especificación completa de los contratos HTTP del API Gateway.
- [[Catalogo-Eventos-AMQP-RabbitMQ]]: Topología declarativa de eventos asíncronos y colas.
- [[Especificacion-DDL-Bases-de-Datos]]: Esquemas SQL multi-schema y validadores BSON MongoDB.
- [[Seguridad-Zero-Trust-y-Anti-IDOR]]: Directivas de seguridad y mitigación de vectores de ataque.
- [[Product-Backlog]]: Backlog ágil ordenado con historias de usuario para el MVP.
