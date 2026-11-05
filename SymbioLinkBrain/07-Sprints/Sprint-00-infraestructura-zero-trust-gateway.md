---
title: "Sprint 00: Infraestructura Zero-Trust, DDLs y Perímetro API Gateway"
type: sprint
status: completed
sprint: 0
goal: "Establecer el perímetro de infraestructura Docker aislada, los esquemas relacionales y NoSQL validados, y el API Gateway con Rate Limiting y Proxy inverso seguro."
start: 2026-10-19
end: 2026-11-01
committed_points: 10
done_points: 10
tags:
  - project/sprint-00
  - infra/zero-trust
  - gateway/security
aliases:
  - "Sprint 0"
  - "Sprint 00"
  - "Sprint 00: Infraestructura Zero-Trust"
date: 2026-10-16
updated: 2026-11-04
related:
  - "[[Product-Backlog]]"
  - "[[MOC-SymbioLink]]"
  - "[[Fase-0-Infraestructura-Zero-Trust]]"
  - "[[MVP-Walking-Skeleton-Blueprint]]"
  - "[[ADR-003-Rol-DML-de-Aplicacion-y-Nomenclatura-BD]]"
  - "[[ADR-005-Gateway-Redis-Fail-Closed-y-Layerbase]]"
  - "[[Sprint-01-identidad-planes-diseno-componentes]]"
---

# 🛡️ Sprint 00: Infraestructura Zero-Trust, DDLs y Perímetro API Gateway

> [!IMPORTANT]
> **Sprint Goal:** Establecer el perímetro de infraestructura Docker aislada, los esquemas relacionales y NoSQL validados, y el API Gateway con Rate Limiting y Proxy inverso seguro.

---

## 👥 Dinámica de Equipo y Colaboración Flexible
- **Marcelo:** Gestión de configuraciones, credenciales de infraestructura, aprovisionamiento cloud (Neon Storage S3, Layerbase Redis), variables de entorno `.env` y revisión arquitectónica.
- **Mario:** Desarrollo activo del código del sprint (API Gateway NestJS: middlewares, guards, proxy inverso Express v5, filtros RFC 9457, topología AMQP RabbitMQ y suite de pruebas unitarias).
- **Enfoque de trabajo:** Fluido y adaptable (sin silos rígidos ni burocracia), avanzando con feedback continuo y pairing según necesidad.
- **Duración del Sprint:** 14 días (2 semanas)
- **Puntos Comprometidos:** 10 Story Points (US-01 y US-02)

---

## 📋 Sprint Backlog

| ID | Historia de Usuario / Enabler | Pts | Foco Principal | Servicio / Componente | Estado |
| :--- | :--- | :---: | :--- | :--- | :--- |
| **US-01** | Infraestructura Zero-Trust, DDLs y Validador MongoDB | 5 | Marcelo (Configuraciones) + Mario (Topología & Scripts) | `infra/docker`, `infra/database/migrations` | `done` |
| **US-02** | API Gateway con Cadena de Responsabilidad y Proxy | 5 | Mario (Desarrollo NestJS) + Marcelo (Configuraciones & Review) | `apps/symbiolink-api-gateway` | `done` |

---

## 🎯 Hitos del Sprint (Milestones)

```mermaid
gantt
    title Cronograma de Hitos - Sprint 00 (14 Días)
    dateFormat  YYYY-MM-DD
    section Hito 1: Perímetro Docker & Broker
    Docker Compose & Red Aislada (Mario)        :h1a, 2026-10-19, 3d
    RabbitMQ Definitions & MinIO (Mario)         :h1b, 2026-10-21, 2d
    section Hito 2: Persistencia & DDLs
    NeonDB 5 Schemas & Revocación Public (Mario) :h2a, 2026-10-22, 3d
    MongoDB $jsonSchema & Seed Temas (Mario/Marcelo):h2b, 2026-10-24, 2d
    section Hito 3: API Gateway & Seguridad
    CORS & Redis Rate Limiter 60/min (Marcelo)   :h3a, 2026-10-23, 3d
    JwtAuthGuard & JTI Blacklist (Marcelo)       :h3b, 2026-10-26, 3d
    Reverse Proxy Express v5 nominal (Marcelo)   :h3c, 2026-10-28, 3d
    section Hito 4: Integración & DoD
    Testing E2E & Smoke Test Perimetral (Pairing):h4a, 2026-10-30, 2d
    SonarQube Gate & Sprint Review (Equipo)      :h4b, 2026-10-31, 2d
```

---

## 🛠️ Desglose Exhaustivo de Tareas y Subtareas

### 📍 Hito 1: Perímetro de Red, Broker AMQP y Storage S3 (Días 1-4)
*Responsable Principal: **Mario*** · *Revisión: **Marcelo***

#### Tarea 1.1: Docker Compose Perimetral Zero-Trust (`infra/docker/docker-compose.yml`)
- [x] **Subtarea 1.1.1:** Configurar red puente `internal-tier` con aislamiento perimetral estricto.
- [x] **Subtarea 1.1.2:** Declarar contenedor de RabbitMQ 3.13 (management) y contenedor Redis 7 Alpine (como fallback local para desarrollo offline, conmutable a Layerbase/Cloud mediante `REDIS_URL`) sin mapear puertos al host (`expose:` interno).
- [x] **Subtarea 1.1.3:** Configurar exposición al host (`ports:`) exclusivamente para `api-gateway` (puerto 3000) y `web-client` (puerto 4200).
- [x] **Subtarea 1.1.4:** Crear archivo `.env.example` centralizado para variables de infraestructura, credenciales de Neon Storage S3 y conexión Redis.

> **Criterio de Aceptación (Gherkin):**
> **Given** el archivo `infra/docker/docker-compose.yml` y un host Docker local,
> **When** se ejecuta `docker compose up -d`,
> **Then** RabbitMQ y Redis quedan accesibles solo dentro de `internal-tier`, y ningún puerto de base de datos o broker queda expuesto al host exterior.

#### Tarea 1.2: Topología Declarativa de RabbitMQ (`infra/rabbitmq/definitions.json`)
- [x] **Subtarea 1.2.1:** Configurar Virtual Host `/symbiolink` y usuario de servicio con permisos restringidos.
- [x] **Subtarea 1.2.2:** Declarar Topic Exchange `symbiolink.events.topic` y Dead Letter Exchange `symbiolink.events.dlx`.
- [x] **Subtarea 1.2.3:** Declarar las 8 colas de eventos con argumentos DLX (`x-dead-letter-exchange`) y bindings de enrutamiento formalizados en [[Catalogo-Eventos-AMQP-RabbitMQ]].

> **Criterio de Aceptación (Gherkin):**
> **Given** el servicio RabbitMQ iniciado con el volumen montado de `definitions.json`,
> **When** se consulta la API de management HTTP `/api/exchanges` y `/api/queues`,
> **Then** el vhost `/symbiolink`, los exchanges topic/dlx y las 8 colas existen con sus políticas DLX sin requerir creación manual.

#### Tarea 1.3: Almacenamiento de Objetos S3 Neon Storage (`infra/scripts/verify-s3-storage.sh` / `.env`)
- [x] **Subtarea 1.3.1:** Configurar credenciales y endpoint S3 de Neon Storage (`AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `AWS_STORAGE_BUCKET_NAME`) en `.env` y `.env.example` (sin commitear secretos reales a git).
- [x] **Subtarea 1.3.2:** Validar bucket `symbiolink-media` en Neon Storage, verificando políticas de lectura pública para avatares y generación de URLs prefirmadas temporales (15 min). *Verificado con `verify-s3-storage`: URL prefirmada 900 s OK; el bucket es `private` (Neon solo permite lectura pública por bucket, ver [[ADR-001-Perimetro-Docker-Zero-Trust-y-Storage-S3]]).*
- [x] **Subtarea 1.3.3:** Mantener perfil opcional `minio-offline` en `docker-compose.yml` para posibilitar desarrollo sin conexión a internet manteniendo la misma interfaz S3. *Verificado en runtime con la imagen `cgr.dev/chainguard/minio` (fijada por digest): `verify-s3-storage` pasa dentro de `internal-tier`. Ver [[ADR-001-Perimetro-Docker-Zero-Trust-y-Storage-S3]].*

> **Criterio de Aceptación (Gherkin):**
> **Given** las credenciales de Neon Storage configuradas en `.env`,
> **When** un cliente S3 invoca `PutObject` y `GeneratePresignedUrl` contra el endpoint de Neon,
> **Then** el objeto binario se almacena correctamente y la URL prefirmada temporal permite la descarga durante 15 minutos.

---

### 📍 Hito 2: Aislamiento Relacional Multi-Schema y Validación BSON (Días 3-7)
*Responsable Principal: **Mario*** · *Validación Arquitectónica: **Marcelo***

#### Tarea 2.1: Ejecución y Validación de DDLs en NeonDB PostgreSQL
- [x] **Subtarea 2.1.1:** Ejecutar `01_symbiolink_identity_db.sql` verificando esquemas `identity_core` e `identity_infra`. *Verificado en PostgreSQL 16 local con `verify-databases`.*
- [x] **Subtarea 2.1.2:** Ejecutar `02_symbiolink_profile_db.sql` verificando esquemas `profile_core` e `profile_infra`. *Ídem.*
- [x] **Subtarea 2.1.3:** Ejecutar `03_symbiolink_plan_db.sql` verificando esquemas `plan_core` e `plan_infra`. *Ídem.*
- [x] **Subtarea 2.1.4:** Ejecutar `04_symbiolink_media_db.sql` verificando esquemas `media_core` e `media_infra`. *Ídem.*
- [x] **Subtarea 2.1.5:** Ejecutar `05_symbiolink_analytics_db.sql` verificando esquemas `analytics_raw`, `analytics_cqrs` y `analytics_infra`. *Ídem.*
- [x] **Subtarea 2.1.6:** Validar la revocación de `CREATE` sobre el esquema `public` para el usuario de aplicación y generación nativa de UUID con `extensions.gen_random_uuid()`. *El dueño sí puede crear en `public`; `<svc>_app_user` recibe `42501`. Ver [[ADR-003-Rol-DML-de-Aplicacion-y-Nomenclatura-BD]].*
- [x] **Subtarea 2.1.7:** Crear un rol DML por servicio (`<svc>_app_user`) con `GRANT`, `ALTER DEFAULT PRIVILEGES` y `search_path` por rol; la contraseña se asigna desde `SYMBIOLINK_APP_USER_PASSWORD` con `infra/scripts/apply-migrations.mjs`.

> **Criterio de Aceptación (Gherkin):**
> **Given** las credenciales del usuario de aplicación (`<svc>_app_user`) en cualquiera de las 5 bases relacionales,
> **When** se intenta ejecutar `CREATE TABLE public.test (id int);`,
> **Then** el motor PostgreSQL rechaza la operación por falta de privilegios (`42501`, `permission denied for schema public`), y el rol solo ejecuta DML sobre los esquemas de su servicio.

#### Tarea 2.2: Validador BSON y Seed en MongoDB Atlas (`06_symbiolink_template_mongo.js`)
- [x] **Subtarea 2.2.1:** Aplicar validador `$jsonSchema` para la colección `templates` garantizando el tipado de `tokens` (colores hexadecimales `^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{8})$` en `global`, `card`, `button` y `avatar`; fuentes y espaciados como texto).
- [x] **Subtarea 2.2.2:** Configurar índice TTL de 7 días (`expireAfterSeconds: 604800`) sobre `publishedAt` en la colección `template_outbox` (no sobre `createdAt`: no debe purgar eventos pendientes).
- [x] **Subtarea 2.2.3:** Insertar los 4 temas fundacionales (`minimal`, `dark`, `creator`, `professional`) de forma idempotente. *Verificado en MongoDB 8 local.*

> **Criterio de Aceptación (Gherkin):**
> **Given** la colección `templates` con validador `$jsonSchema`,
> **When** se inserta un documento con un color inválido (ej. `tokens.global.backgroundColor = "color_invalido"`),
> **Then** MongoDB rechaza la inserción con `Document failed validation` (código 121).

#### Tarea 2.3: Suite de verificación automatizada (`infra/scripts/verify-databases.mjs`)
- [x] **Subtarea 2.3.1:** `apply-migrations.mjs` aplica los 6 scripts de forma idempotente e imprime el destino (`host/base`) antes de ejecutar.
- [x] **Subtarea 2.3.2:** `verify-databases.mjs` (51 aserciones Given-When-Then): esquemas, tablas, UUID por defecto, `42501` en `public`, `search_path`, validador BSON, TTL y seed.

#### Tarea 2.4: Ejecución contra Neon y Atlas reales
- [x] **Subtarea 2.4.1:** Con `.env` (`SYMBIOLINK_APP_USER_PASSWORD`, `MONGODB_URI` → `symbiolink_template_db`), `yarn --cwd infra/scripts db:apply` y `db:verify` ejecutados contra Neon (5 bases) y Atlas: **51/51 en verde**. Las bases ya contenían una versión previa distinta; se hizo reset (`DROP SCHEMA … CASCADE` y drop de `templates`/`template_outbox`) y se reaplicó el DDL. Registro en [[ADR-003-Rol-DML-de-Aplicacion-y-Nomenclatura-BD]]; procedimiento paso a paso en [[Procedimiento-Reset-y-Reaplicacion-DDL]].
- [x] **Subtarea 2.4.2:** Rotación de credenciales de `.env` (Neon, Atlas y `SYMBIOLINK_APP_USER_PASSWORD`). Rotación automática completada para las 5 bases Neon (`neondb_owner` vía `db:rotate-neon-owners`) y para los 5 roles DML (`SYMBIOLINK_APP_USER_PASSWORD` vía `db:rotate-app-password`), con suite `db:verify` 51/51 en verde. Usuario Atlas (`dmarcelo201_db_user`) rotado en consola web y `.env` actualizado; `db:apply` + `db:verify` repetidos con las credenciales nuevas: 51/51 en verde.

---

### 📍 Hito 3: API Gateway - Cadena de Responsabilidad y Proxy Inverso (Días 5-11)
*Responsable Principal: **Marcelo*** · *Soporte & Pruebas: **Mario***

#### Tarea 3.1: Cadena de Responsabilidad (Middlewares y Guards)
- [x] **Subtarea 3.1.1:** `CorsWhitelistMiddleware`: Leer orígenes permitidos desde `CORS_ALLOWED_ORIGINS` y bloquear orígenes no confiables con error semántico. *PR #12: whitelist con 403 RFC 9457 y preflight 204.*
- [x] **Subtarea 3.1.2:** `RedisRateLimiterGuard`: Ventana fija en Redis de 60 peticiones/minuto por IP con cabeceras `Retry-After` y código RFC 9457 `429 Too Many Requests`. *PR #13: ventana fija de 60/min; la petición 61 recibe 429 con `Retry-After`.*
- [x] **Subtarea 3.1.3:** `JwtAuthGuard`: Validación de tokens JWT y verificación contra lista negra de revocación `jti` en Redis. *PR #15: solo RS256, exige `sub`/`jti`/`role` y consulta `jwt:blacklist:<jti>`.*
- [x] **Subtarea 3.1.4:** Sanitización e inyección de cabeceras downstream seguras (`X-Account-Id`, `X-User-Role`, `X-Client-Ip`), eliminando cualquier header spoofed previo. *PR #15: el Gateway descarta lo que envíe el cliente y fija las tres cabeceras.*

> **Criterio de Aceptación (Gherkin):**
> **Given** una IP cliente que realiza 60 peticiones en 60 segundos,
> **When** envía la petición número 61,
> **Then** el API Gateway responde inmediatamente con `429 Too Many Requests` sin delegar tráfico a microservicios downstream.

#### Tarea 3.2: Reverse Proxy Controller Dinámico (Express v5)
- [x] **Subtarea 3.2.1:** Implementar controlador proxy usando sintaxis nominal de rutas comodín de Express v5 (`/*path`). *PR #14: `@All('*path')` con `fetch` nativo, sin dependencias nuevas.*
- [x] **Subtarea 3.2.2:** Mapear enrutamiento transparente hacia los 6 microservicios internos (`/api/v1/auth/*`, `/api/v1/profiles/*`, `/api/v1/plans/*`, etc.). *PR #14: tabla de prefijos `/api/v1/...` a los 6 servicios.*
- [x] **Subtarea 3.2.3:** Formateador de excepciones downstream bajo el estándar RFC 9457 `ProblemDetails` (sucesor oficial de RFC 7807). *PR #12 (filtro) y PR #14 (errores downstream normalizados).*
- [x] **Subtarea 3.2.4:** Auditoría de dependencias: Validar que el Gateway tenga CERO importaciones o dependencias de RabbitMQ. *PR #14: prueba automática sin dependencias `amqp`/`rabbit`.*

> **Criterio de Aceptación (Gherkin):**
> **Given** el API Gateway activo y un microservicio downstream de destino,
> **When** un cliente envía `GET /api/v1/health/*path`,
> **Then** el Gateway redirige la petición preservando body, query y agregando las cabeceras internas sanitizadas.

---

### 📍 Hito 4: Integración, Pruebas Automatizadas y Cierre (Días 11-14)
*Responsables: **Marcelo & Mario (Pair Programming)***

#### Tarea 4.1: Suite de Pruebas Unitarias y Smoke Tests Perimetrales
- [x] **Subtarea 4.1.1:** Pruebas unitarias F.I.R.S.T. en Vitest para `CorsWhitelistMiddleware`, `RedisRateLimiterGuard` y `JwtAuthGuard` con mocks de Redis. *PR #12, #13 y #15: Vitest de CORS, rate limiter y JWT guard con mocks de Redis.*
- [x] **Subtarea 4.1.2:** Script de comprobación de salud perimetral `infra/scripts/verify-health.ps1` / `verify-health.sh` que comprueba conectividad con RabbitMQ, Redis, MinIO y bases de datos. *PR #16: `verify-health.mjs` con envoltorios `.sh` y `.ps1` (solo alcanzabilidad TCP).*

#### Tarea 4.2: Control de Calidad y Definition of Done
- [x] **Subtarea 4.2.1:** Análisis estático de código: 0 warnings en linter y SonarQube Rating 'A'. *Verificado el 2026-11-04 con SonarQube Community 26.10.0.133078 local (contenedor `sonarqube:community`, scanner `@sonar/scan` 5.0.2) sobre `dev` + 2 correcciones (commits `08b4909`, `5013fc5`), 724 líneas de código: `reliability_rating` 1.0 (A) con 0 bugs; `security_rating` 1.0 (A) con 0 vulnerabilidades; `sqale_rating` 1.0 (A), `sqale_debt_ratio` 0.0 y 0 code smells; 0 Security Hotspots (`security_review_rating` 1.0); `duplicated_lines_density` 0.0; cobertura 92.5 % (unit + e2e); Quality Gate `OK`. El primer análisis halló 2 code smells Blocker (S3516 en `JwtAuthGuard.canActivate` y S2699 en el e2e de `/`); se corrigieron y el segundo análisis dio 0 issues abiertos. Criterios: regla 06 §1.*
- [x] **Subtarea 4.2.2:** Verificación de funciones <= 20 líneas y complejidad cognitiva <= 8. *Medido con `oxlint` (funciones ≤ 20 líneas, ≤ 3 parámetros, complejidad ciclomática ≤ 8, sin contar specs). Complejidad cognitiva medida el 2026-11-04 con `eslint-plugin-sonarjs` (`sonarjs/cognitive-complexity` en 8, la misma regla de SonarQube): 0 hallazgos en los 19 archivos de producción del Gateway en `dev`; la regla se comprobó con una función de prueba (16).*
- [x] **Subtarea 4.2.3:** Actualización de notas de arquitectura en Obsidian [[SymbioLinkBrain]]. *Esta nota.*

---

## 🛑 Definición de Terminado (Definition of Done - DoD)
Para dar por finalizado el Sprint 00, cada historia y tarea debe cumplir estrictamente:
1. **Calidad de Código:** Funciones <= 20 líneas, máximo 3 argumentos, complejidad cognitiva <= 8. Cero magic numbers y constantes nombradas.
2. **Seguridad Zero-Trust:** Solo puertos de Gateway (3000) y Web Client (4200) expuestos al host en `docker-compose.yml`. Todos los demás servicios usan `expose:`.
3. **Persistencia Segura:** Ninguna tabla creada en esquema `public`. Acceso restringido a `*_core` y `*_infra`. PKs generadas con `gen_random_uuid()`.
4. **Validación MongoDB:** Validador `$jsonSchema` activo y rechazando documentos mal formados. Colección `template_outbox` con índice TTL de 7 días.
5. **Gateway Desacoplado:** Cero dependencias de RabbitMQ en el Gateway. Rate Limiter (60 req/min) y CORS Whitelist verificados.
6. **Testing:** Pruebas unitarias y de integración F.I.R.S.T. pasando al 100% en verde con aserciones Given-When-Then.
7. **Documentación Persistida:** Registro completo del sprint en el Segundo Cerebro [[Product-Backlog]], [[MOC-SymbioLink]] y base de datos [[Sprints.base]].

---

## ⚠️ Riesgos y Dependencias
- **Dependencia de Conectividad Cloud:** El acceso a NeonDB PostgreSQL y MongoDB Atlas requiere conexión a internet estable. *Mitigación:* Variables de entorno con opción de fallback a contenedores PostgreSQL locales si se requiere desarrollo offline.
- **Versión de Express v5 en NestJS 11:** La sintaxis de comodines en Express v5 (`/*path`) difiere de v4 (`*`). *Mitigación:* Se implementa con el formato nominal estricto verificado en pruebas unitarias.

---

## 📝 Registro Diario (Daily Log)
- **2026-10-19:** Planificación del sprint completada. Asignación de tareas entre Marcelo y Mario.
- **2026-10-20:** Hito 1 entregado en PR (compose Zero-Trust, `definitions.json` con 9 colas y verificación S3 contra Neon). Siguiente: Hito 2 (DDLs en NeonDB y validador Mongo). Impedimentos: los nombres reales de las bases son `symbiolink_*_db` y las migraciones usan `symbio_*_db`.
- **2026-10-20 (Hito 2):** Rol DML por servicio, validador BSON endurecido, seed de los 4 temas y suite `verify-databases` (51/51 en PostgreSQL 16 + MongoDB 8 locales). Impedimento resuelto: se adopta `symbiolink_*_db` ([[ADR-003-Rol-DML-de-Aplicacion-y-Nomenclatura-BD]]). Ejecutado en Neon/Atlas tras un reset (51/51). Hallazgo: `pgcrypto` estaba instalada en `public` en `identity`; el DDL ahora la recrea en `extensions`. Credenciales rotadas y re-verificadas (2.4.2).
- **2026-11-03 (US-02):** Gateway implementado en 4 PRs encadenados (#12 a #15) y script de salud (#16). Pruebas: 81 unitarias y 19 e2e en verde, lint sin avisos. Pendiente: aprobación de Marcelo, medición con SonarQube (4.2.1) y decidir si `done_points` pasa a 10.
- **2026-11-04 (US-02):** #13, #14, #15 y #18 mergeados en `dev`. #15 incorpora la revisión de Redis: el limiter y la lista negra de `jti` fallan cerrados (503 RFC 9457 en ~1 s), `exp` obligatorio en el JWT, `GET /health` público, contador atómico (`MULTI` + `EXPIRE NX`, verificado en Layerbase Redis 7.2.15) y SNI explícito para `rediss://`. Verificado sobre `dev`: 89 unitarias y 21 e2e en verde, lint, build y `tsc` limpios. Pendiente: análisis en SonarQube (4.2.1) y `done_points`.
- **2026-11-04 (cierre US-02):** #20 mergeado en `dev`: el gateway se conecta a Redis al arrancar, porque contra Layerbase (~180 ms de ida y vuelta) el handshake TCP+TLS de la primera petición superaba el timeout de 1 s y daba 503. Prueba de punta a punta contra Layerbase 7.2.15: `/health` 200, privada sin token 401, token válido 200 con cabeceras sanitizadas, `jti` revocado 401, petición 61 con 429 y `Retry-After`. SonarQube local: Rating A en los cinco pilares y 0 issues (ver 4.2.1). `done_points` pasa a 10. El CI de GitHub no corre por un problema de facturación de la cuenta, no por el código; los guardrails de infra pasan en local.

---

## 🔍 Review
- **Incremento:** API Gateway NestJS completo (CORS whitelist, rate limiter Redis de 60/min, `JwtAuthGuard` con lista negra de `jti`, reverse proxy Express v5 a los 6 servicios y errores RFC 9457; Redis falla cerrado, ver [[ADR-005-Gateway-Redis-Fail-Closed-y-Layerbase]]), con SonarQube Rating A. Infraestructura Zero-Trust en Docker, RabbitMQ con topología completa, Neon Storage S3, 5 bases de datos NeonDB PostgreSQL con esquemas aislados y roles DML (`<svc>_app_user`), MongoDB Atlas con validador BSON $jsonSchema y 4 temas base, suite automatizada con 51/51 aserciones en verde, y plantillas modulares `.env.example` por microservicio (ADR-004).
- **Feedback:** La US-01 se cerró exitosamente con máxima garantía QA (51/51). La US-02 (API Gateway NestJS) no llegó a cerrarse el 2026-11-01: se terminó el 2026-11-04, ya iniciado el [[Sprint-01-identidad-planes-diseno-componentes|Sprint 01]], con 89 pruebas unitarias y 21 e2e en verde y SonarQube Rating A. El sprint pasa a 10/10 puntos.
- **Cambios propuestos al backlog:** US-02 cerrada en el Sprint 00; sale de los puntos comprometidos del Sprint 01 (23 → 18).

---

## 💡 Retrospectiva
- **Funcionó:** Aislamiento perimetral estricto, suite automatizada verify-databases.mjs (51/51) y desacoplamiento de secretos por servicio.
- **Dolió:** Drift en esquemas iniciales de NeonDB que requirieron reset idempotente y rotación de contraseñas.
- **Acciones (máx. 3, con responsable):**
  1. Integrar guardrails de CI para verificar variables de entorno y migraciones en cada PR (Mario - Completado en PR #6).
  2. Implementar la US-02 antes de abordar Identity (Mario & Marcelo). Completado el 2026-11-04 (PR #12 a #15, #18 y #20).
  3. Establecer handoff claro de diseño en el Día 6 del Sprint 01 (Laura & Sebastián).

---

## 🔗 Navegación
- [[Product-Backlog]] · [[MOC-SymbioLink]] · [[Fase-0-Infraestructura-Zero-Trust]] · [[MVP-Walking-Skeleton-Blueprint]] · [[Sprints.base]]
