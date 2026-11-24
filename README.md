# 🌐 SymbioLink - Enterprise Digital Presence Platform

[![Architecture](https://img.shields.io/badge/Architecture-Hexagonal%20%7C%20DDD%20%7C%20CQRS-blue.svg)](#arquitectura-del-sistema)
[![Security](https://img.shields.io/badge/Security-Zero--Trust%20%7C%20Anti--IDOR-red.svg)](#seguridad-zero-trust)
[![Quality](https://img.shields.io/badge/Quality-SonarQube%20%27A%27%20Zero--Warnings-brightgreen.svg)](#código-limpio-y-calidad)
[![Obsidian PKM](https://img.shields.io/badge/Second%20Brain-Obsidian%20Vault-purple.svg)](./SymbioLinkBrain/00-Inbox/MOC-SymbioLink.md)

**SymbioLink** es una plataforma distribuida de enlaces personales, identidad digital y presencia web de grado empresarial (estilo Linktree). Diseñada bajo los principios de **Arquitectura Orientada a Servicios (SOA)**, **Domain-Driven Design (DDD)**, **CQRS**, comunicación asíncrona mediante **Transactional Outbox / Idempotent Inbox** y un modelo riguroso de **Seguridad Zero-Trust**.

---

## 🏛️ Arquitectura del Sistema y Servicios

```text
                                 +--------------------------------+
                                 |  Web Client (Angular 22+)      |
                                 |  - SSR: /:username (SEO)       |
                                 |  - CSR: /dashboard, /admin     |
                                 +---------------+----------------+
                                                 | (HTTPS / WSS)
                                                 v
                                 +--------------------------------+
                                 |  API Gateway (NestJS 11)       |
                                 |  - CORS Whitelist              |
                                 |  - Redis Rate Limit (60/min)   |
                                 |  - JWT & Redis JTI Blacklist   |
                                 +---------------+----------------+
                                                 | (Internal Tier)
  +--------------+---------------+---------------+---------------+---------------+---------------+
  |              |               |               |               |               |               |
  v              v               v               v               v               v               v
+------------+ +------------+ +------------+ +------------+ +------------+ +------------+ +------------+
|ms-identity | |ms-profile  | |ms-payment  | |ms-plan     | |ms-media    | |ms-template | |ms-analytics|
|Java 27     | |Java 27     | |Java 27     | |Python 3.12 | |Python 3.12 | |NestJS 11   | |NestJS 11   |
|Spring 4.x  | |Spring 4.x  | |Spring 4.x  | |Django Clean| |Django + S3 | |Mongoose    | |PostgreSQL  |
|NeonDB      | |NeonDB      | |NeonDB      | |NeonDB      | |MinIO S3    | |MongoDB Rs0 | |CQRS DB     |
+-----+------+ +-----+------+ +-----+------+ +-----+------+ +------------+ +-----+------+ +-----+------+
      |              |              |              |                             |              ^
      +--------------+--------------+--------------+-----------------------------+--------------+
                                    | (Topic: symbiolink.events.topic)
                                    v
                           +-----------------+
                           | RabbitMQ Broker |
                           +-----------------+
```

---

## 💻 Matriz de Servicios y Stack Tecnológico

| Servicio | Directorio | Lenguaje & Framework | Puerto Local | Persistencia | Responsabilidad Principal |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`web-client`** | `apps/symbiolink-web-client` | Angular 22+ Standalone + Signals | `4200` / `4000` | Gateway REST | Fachada pública `/:username` en SSR con OpenGraph/JSON-LD; Studio `/dashboard`, `/dashboard/stats` y `/admin` en CSR. |
| **`api-gateway`** | `apps/symbiolink-api-gateway` | NestJS 11 + TypeScript 5.8+ Estricto | `3000` | Redis 7.4 | Proxy inverso, CORS whitelist, limitador de tasa y lista negra de revocación JWT/cuenta. |
| **`ms-identity`** | `apps/symbiolink-ms-identity` | Java 27 + Spring Boot 4.x (Virtual Threads) | `8081` | NeonDB (`symbiolink_identity_db`) | Registro Argon2id, login RS256, rotación refresh, moderación admin y publicación Outbox. |
| **`ms-profile`** | `apps/symbiolink-ms-profile` | Java 27 + Spring Boot 4.x | `8082` | NeonDB (`symbiolink_profile_db`) | Perfiles 1:N, Composite de enlaces y bloques (`HEADER`/`MEDIA_EMBED`/`CONTACT`/`SOCIALS_GROUP`), cuotas pesimistas y anti-IDOR. |
| **`ms-payment`** | `apps/symbiolink-ms-payment` | Java 27 + Spring Boot 4.x (Gradle) | `8083` | NeonDB (`symbiolink_payments_db`) | Checkout simulado idempotente, webhooks HMAC, máquina de estados y reembolso total/prorrateado (`30d` / `365d`). |
| **`ms-plan`** | `apps/symbiolink-ms-plan` | Python 3.12 + Django + DRF Clean | `8000` | NeonDB (`symbiolink_plan_db`) | Catálogo público de planes (`BASICO`, `PRO`, `ENTERPRISE`), Strategy Pattern, asignación y cuotas Outbox. |
| **`ms-media`** | `apps/symbiolink-ms-media` | Python 3.12 + Django + MinIO SDK | `8001` | NeonDB (`symbiolink_media_db`) + MinIO | Validación por Magic Numbers (`2048 B`), deduplicación SHA-256 (`64 KB`) y conversión WebP Pillow. |
| **`ms-template`** | `apps/symbiolink-ms-template` | NestJS 11 + Mongoose | `3001` | MongoDB Atlas / `rs0` (`symbiolink_template_db`) | Catálogo público/admin de temas visuales, tokens `$jsonSchema` y transacciones multi-documento Outbox. |
| **`ms-analytics`** | `apps/symbiolink-ms-analytics` | NestJS 11 + PostgreSQL CQRS | `3002` | NeonDB (`symbiolink_analytics_db`) | Ingesta asíncrona `202 Accepted` vía RabbitMQ (`analytics.visits.queue`, `analytics.clicks.queue`), ventana UTC por nivel y rollups O(1). |

---

## 🌊 Hoja de Ruta: Las 5 Oleadas del Walking Skeleton

El MVP se ejecuta de manera secuencial y estructurada en 5 Oleadas de integración:

1. **Oleada 1: Cimientos de Infraestructura Zero-Trust, DDLs y API Gateway**
   - Ejecución de migraciones en NeonDB (esquemas `*_core`, `*_infra`, `extensions`).
   - Validador `$jsonSchema` e índices TTL en MongoDB Atlas para plantillas.
   - API Gateway en NestJS 11 con cadena de middlewares (CORS -> Redis Rate Limit -> JWT Guard) y proxy nominal Express v5 (`/*path`).
2. **Oleada 2: Cimiento de Identidad y Licencias (`ms-identity` + `ms-plan`)**
   - Registro y autenticación con Transactional Outbox Relay en Java 27.
   - Consumidor Inbox idempotente en Django para aprovisionamiento del plan `BASICO` y transición a `PRO`.
3. **Oleada 3: Catálogo de Templates y Aduana Multimedia (`ms-template` + `ms-media`)**
   - Gestión de temas y tokens de diseño en MongoDB Atlas con transacciones seguras.
   - Servicio multimedia en Python 3.14 con validación binaria (magic numbers), deduplicación SHA-256 y WebP a MinIO S3.
4. **Oleada 4: Núcleo de Dominio Multi-Perfil 1:N y Telemetría (`ms-profile` + `ms-analytics`)**
   - Agregado `Profile`, árbol Composite de bloques/enlaces y protección anti-IDOR `(id, accountId)`.
   - Política de ajuste automático por downgrade (`AdjustProfilesOnPlanDowngradePolicy`).
   - Ingesta no bloqueante de clics/visitas `202 Accepted` y rollups analíticos diarios O(1).
5. **Oleada 5: Frontend Web Angular (Smart & Dumb Components + SSR SEO)**
   - Zona A: Fachada pública `/:username` renderizada en SSR con inyección de OpenGraph y JSON-LD.
   - Zona B: Workspace `/dashboard` en CSR puro con Signals, selector multi-perfil, simulador de planes y modal contextual de upgrade.

---

## 🧠 Segundo Cerebro: Memoria Técnica Persistente (Obsidian PKM)

Toda la documentación técnica, contratos de API, especificaciones DDL, topología AMQP y registros de decisiones arquitectónicas (ADRs) residen en el directorio **[`SymbioLinkBrain/`](./SymbioLinkBrain/00-Inbox/MOC-SymbioLink.md)** bajo la metodología **Zettelkasten + P.A.R.A.**:

- **[`MOC-SymbioLink.md`](./SymbioLinkBrain/00-Inbox/MOC-SymbioLink.md):** Mapa de Contenido Maestro e índice de navegación general.
- **[`MVP-Walking-Skeleton-Blueprint.md`](./SymbioLinkBrain/01-Projects/MVP-Walking-Skeleton-Blueprint.md):** Guía maestra y especificación paso a paso del Walking Skeleton.
- **[`Catalogo-Contratos-Endpoints-REST.md`](./SymbioLinkBrain/03-Resources/Catalogo-Contratos-Endpoints-REST.md):** Especificación de los 28 endpoints HTTP.
- **[`Catalogo-Eventos-AMQP-RabbitMQ.md`](./SymbioLinkBrain/03-Resources/Catalogo-Eventos-AMQP-RabbitMQ.md):** Catálogo de eventos asíncronos y colas.
- **[`Especificacion-DDL-Bases-de-Datos.md`](./SymbioLinkBrain/03-Resources/Especificacion-DDL-Bases-de-Datos.md):** Esquemas de bases de datos relacionales y NoSQL.
- **[`Product-Backlog.md`](./SymbioLinkBrain/07-Sprints/Product-Backlog.md):** Backlog ágil priorizado con historias de usuario y criterios de aceptación.

---

## 🚀 Inicio Rápido para Desarrolladores

### 1. Prerrequisitos
- **Docker & Docker Compose** (v24+)
- **Node.js** (v22+) & **Yarn** (v4+ vía Corepack)
- **Java JDK 27**
- **Python 3.12** (con `venv`)

### 2. Stack Local Autónomo y Verificación Rápida
```bash
# Levantar los 9 servicios + PostgreSQL + MongoDB rs0 + MinIO + Redis + RabbitMQ + semillas
node infra/scripts/local-stack.mjs up
node infra/scripts/local-stack.mjs seed
node infra/scripts/local-stack.mjs verify

# Conectar con servicios cloud declarados en .env y apps/*/.env
docker compose --env-file .env -f infra/docker/docker-compose.yml up -d

# Verificación unit + lint + typecheck paralela en los 9 servicios (sin Docker)
node infra/scripts/verify-fast.mjs
```

### 3. Migraciones de Base de Datos
Aplicar los scripts ubicados en `infra/database/migrations/`:
1. `01_symbiolink_identity_db.sql`
2. `02_symbiolink_profile_db.sql`
3. `03_symbiolink_plan_db.sql`
4. `04_symbiolink_media_db.sql`
5. `05_symbiolink_analytics_db.sql`
6. `06_symbiolink_template_mongo.js` (MongoDB Replica Set `rs0`)
7. `07_symbiolink_payments_db.sql` (`ms-payment`)

### 4. Ejecución de Microservicios
Consultar la sección 5 de `AGENTS.md` o el apartado 7 de [`MVP-Walking-Skeleton-Blueprint.md`](./SymbioLinkBrain/01-Projects/MVP-Walking-Skeleton-Blueprint.md) para levantar cada servicio en su puerto correspondiente.

---

## 🛡️ Estándares de Calidad y Gobernanza
- **Clean Code:** Métodos <= 20 líneas, máximo 3 argumentos, cero flag arguments booleanos.
- **Anti-IDOR:** Toda consulta y mutación valida la tupla `(id, accountId)`.
- **SonarQube:** Calificación 'A', cero warnings y extracción de constantes duplicadas (S1192).
- **Cierre de Recursos:** Cero fugas de memoria con bloques deterministas (`finally { session.endSession(); }`, `with`, `takeUntilDestroyed()`).
