# Sprint 00: Infraestructura Zero-Trust, DDLs y Perímetro API Gateway

> **Sprint Goal:** Establecer el perímetro de infraestructura Docker aislada, los esquemas relacionales y NoSQL validados, y el API Gateway con Rate Limiting y Proxy inverso seguro.
>
> **Periodo:** 2026-10-19 al 2026-11-01 (14 días / 2 semanas)  
> **Capacidad / Equipo:** 2 Desarrolladores: Marcelo (*Lead Arquitectura, Gateway y Backend*) y Mario (*Lead Infraestructura, Datos y Broker*)  
> **Puntos Comprometidos:** 10 Story Points (US-01 y US-02)  
> **Puntos Completados:** 5 Story Points (US-01: 100% completada y mergeada)  
> **Puntos Transferidos:** 5 Story Points (US-02: transferida al arranque del Sprint 01)  
> **Estado:** `completed` / `closed`

---

## 1. Contexto y Objetivos del Sprint

Para la construcción del **Walking Skeleton** de **SymbioLink**, es un antipatrón implementar lógica de negocio distribuida sin contar con el sustrato de infraestructura perimetral, la topología del broker de mensajería y la persistencia de datos debidamente aislada.

Este Sprint 00 tuvo como objetivo dotar al monorepo de:
1. **Perímetro Docker Zero-Trust:** Red aislada `internal-tier` donde sólo el API Gateway y el Frontend Web tienen puertos expuestos al host.
2. **Broker AMQP Declarativo:** RabbitMQ con Virtual Host `/symbiolink`, Topic Exchange, Dead Letter Exchange y las 8 colas del sistema configuradas.
3. **Persistencia Relacional Multi-Schema:** 5 bases de datos en NeonDB PostgreSQL con aislamiento en esquemas `*_core` y `*_infra`, esquema `public` revocado y claves primarias `gen_random_uuid()`.
4. **Persistencia Documental BSON:** MongoDB Atlas con validador `$jsonSchema` para tokens de diseño y colección `template_outbox` con purga TTL de 7 días.
5. **API Gateway Seguro con NestJS y Express v5:** Cadena de responsabilidad con CORS Whitelist, Rate Limiting de 60 req/min en Redis, verificación de JTI revocados y Reverse Proxy Controller con sintaxis nominal `/*path`.

---

## 2. Dinámica de Equipo y Colaboración Flexible

- **Marcelo:** Gestión de configuraciones, credenciales de infraestructura, aprovisionamiento cloud (Neon Storage S3, Layerbase Redis), variables de entorno `.env` (ADR-004) y revisión arquitectónica.
- **Mario:** Desarrollo activo de scripts de infraestructura, migraciones DDL NeonDB, validador BSON Atlas y topología AMQP RabbitMQ.

| Área / Componente | Foco Principal | Apoyo / Revisión | Estado |
| :--- | :--- | :--- | :---: |
| **Configuraciones Cloud & Variables (.env)** | **Marcelo** | Mario | **DONE** |
| **Neon Storage S3 & Redis Layerbase (Setup)** | **Marcelo** | Mario | **DONE** |
| **Topología RabbitMQ & Docker Compose** | **Mario** | Marcelo | **DONE** |
| **DDLs NeonDB & Validador Mongo Atlas** | **Mario** | Marcelo | **DONE** |
| **API Gateway NestJS (Cadena & Proxy)** | **Mario** | Marcelo | *Rolado a Sprint 01* |

---

## 3. Desglose Exhaustivo de Hitos y Tareas

### ✅ Hito 1: Perímetro de Red, Broker AMQP y Storage S3 (100% DONE — PR #1)
- [x] **Tarea 1.1: Docker Compose Perimetral Zero-Trust (`infra/docker/docker-compose.yml`)**
  - [x] Subtarea 1.1.1: Configurar red puente `internal-tier` con aislamiento perimetral estricto.
  - [x] Subtarea 1.1.2: Declarar contenedores de RabbitMQ 3.13 (management) y Redis 7 Alpine (fallback offline conmutable a Layerbase/Cloud mediante `REDIS_URL`) sin mapear puertos al host (`expose:` interno).
  - [x] Subtarea 1.1.3: Configurar exposición al host (`ports:`) exclusivamente para `api-gateway` (puerto 3000) y `web-client` (puerto 4200).
  - [x] Subtarea 1.1.4: Crear archivo `.env.example` centralizado para variables de infraestructura, credenciales de Neon Storage S3 y conexión Redis.
- [x] **Tarea 1.2: Topología Declarativa de RabbitMQ (`infra/rabbitmq/definitions.json`)**
  - [x] Subtarea 1.2.1: Configurar Virtual Host `/symbiolink` y usuario de servicio con permisos restringidos.
  - [x] Subtarea 1.2.2: Declarar Topic Exchange `symbiolink.events.topic` y Dead Letter Exchange `symbiolink.events.dlx`.
  - [x] Subtarea 1.2.3: Declarar las 8 colas de eventos con argumentos DLX (`x-dead-letter-exchange`) y bindings de enrutamiento formalizados.
- [x] **Tarea 1.3: Almacenamiento de Objetos S3 Neon Storage (`infra/scripts/verify-s3-storage.sh` / `.env`)**
  - [x] Subtarea 1.3.1: Configurar credenciales y endpoint S3 de Neon Storage (`AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `AWS_STORAGE_BUCKET_NAME`) en `.env` y `.env.example`.
  - [x] Subtarea 1.3.2: Validar bucket `symbiolink-media` en Neon Storage, verificando políticas de lectura pública para avatares y generación de URLs prefirmadas temporales (15 min).
  - [x] Subtarea 1.3.3: Mantener perfil opcional `minio-offline` en `docker-compose.yml` para desarrollo sin conexión a internet.

### ✅ Hito 2: Aislamiento Relacional Multi-Schema y Validación BSON (100% DONE — PR #2)
- [x] **Tarea 2.1: Ejecución y Validación de DDLs en NeonDB PostgreSQL**
  - [x] Subtarea 2.1.1: Ejecutar `01_symbiolink_identity_db.sql` verificando esquemas `identity_core` e `identity_infra`.
  - [x] Subtarea 2.1.2: Ejecutar `02_symbiolink_profile_db.sql` verificando esquemas `profile_core` e `profile_infra`.
  - [x] Subtarea 2.1.3: Ejecutar `03_symbiolink_plan_db.sql` verificando esquemas `plan_core` e `plan_infra`.
  - [x] Subtarea 2.1.4: Ejecutar `04_symbiolink_media_db.sql` verificando esquemas `media_core` e `media_infra`.
  - [x] Subtarea 2.1.5: Ejecutar `05_symbiolink_analytics_db.sql` verificando esquemas `analytics_raw` y `analytics_cqrs`.
  - [x] Subtarea 2.1.6: Validar la revocación de `CREATE` sobre el esquema `public` para el usuario de aplicación y generación nativa de UUID con `gen_random_uuid()` (error `42501` en `public`).
  - [x] Subtarea 2.1.7: Creación de roles DML restringidos `<servicio>_app_user` según ADR-003.
- [x] **Tarea 2.2: Validador BSON y Seed en MongoDB Atlas (`06_symbiolink_template_mongo.js`)**
  - [x] Subtarea 2.2.1: Aplicar validador `$jsonSchema` para la colección `templates` garantizando el tipado de `themeTokens`.
  - [x] Subtarea 2.2.2: Configurar índice TTL de 7 días (`expireAfterSeconds: 604800`) en la colección `template_outbox`.
  - [x] Subtarea 2.2.3: Insertar los 4 temas fundacionales (`minimal`, `dark`, `creator`, `professional`).
- [x] **Tarea 2.3: Suite de verificación automatizada**
  - [x] Ejecución de `verify-databases.mjs` con **51/51 aserciones en verde** en local y cloud.
  - [x] Rotación exitosa de contraseñas de dueños Neon y roles de aplicación.

### ⏳ Hito 3: API Gateway - Cadena de Responsabilidad y Proxy Inverso (Transferido al Sprint 01)
- [ ] **Tarea 3.1: Cadena de Responsabilidad (Middlewares y Guards)**
  - Subtarea 3.1.1: `CorsWhitelistMiddleware`: Leer orígenes permitidos desde `CORS_ALLOWED_ORIGINS`.
  - Subtarea 3.1.2: `RedisRateLimiterGuard`: Ventana fija en Redis de 60 peticiones/minuto por IP con RFC 9457 `429`.
  - Subtarea 3.1.3: `JwtAuthGuard`: Validación de tokens JWT y verificación contra lista negra `jti` en Redis.
  - Subtarea 3.1.4: Sanitización e inyección de cabeceras downstream seguras (`X-Account-Id`, `X-User-Role`, `X-Client-Ip`).
- [ ] **Tarea 3.2: Reverse Proxy Controller Dinámico (Express v5)**
  - Subtarea 3.2.1: Implementar controlador proxy usando sintaxis nominal de rutas comodín de Express v5 (`/*path`).
  - Subtarea 3.2.2: Mapear enrutamiento transparente hacia los 6 microservicios internos.
  - Subtarea 3.2.3: Formateador de excepciones downstream bajo el estándar RFC 9457 `ProblemDetails`.

### ⏳ Hito 4: Integración, Pruebas Automatizadas y Cierre (Transferido al Sprint 01)
- [ ] **Tarea 4.1: Suite de Pruebas Unitarias y Smoke Tests Perimetrales**
  - Subtarea 4.1.1: Pruebas unitarias F.I.R.S.T. en Vitest para Guards y Middlewares.
  - Subtarea 4.1.2: Script de comprobación de salud perimetral `infra/scripts/verify-health.ps1`.
- [ ] **Tarea 4.2: Control de Calidad y Definition of Done**
  - Subtarea 4.2.1: 0 warnings en linter y SonarQube Rating 'A'.

---

## 4. Incremento Entregado y Cierre del Sprint 00

1. **Infraestructura Zero-Trust 100% Operativa:** Contenedores aislados en `internal-tier`, RabbitMQ con topología completa, S3 en Neon Storage.
2. **Persistencia Aislada y Segura:** 5 bases PostgreSQL NeonDB con roles DML independientes, esquemas cerrados, MongoDB Atlas con validación `$jsonSchema` BSON y suite de 51 aserciones en verde.
3. **Gobernanza y CI Guardrails:** Integración en GitHub Actions (`.github/workflows/infra-guardrails.yml`) y plantillas modulares `.env.example` por microservicio (ADR-004).
4. **Decisión de Transición:** La US-02 (API Gateway con NestJS) se transfiere formalmente a los primeros 3 días del Sprint 01, coincidiendo con la incorporación de Sebastián y Laura para el trabajo en paralelo.
