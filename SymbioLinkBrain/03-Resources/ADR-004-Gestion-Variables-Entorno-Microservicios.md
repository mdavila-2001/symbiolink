---
title: "ADR-004: Gestión modular de variables de entorno por microservicio"
type: adr
status: accepted
tags:
  - architecture/configuration
  - security/least-privilege
  - devops/coolify
aliases:
  - "ADR-004"
date: 2026-10-23
updated: 2026-10-26
related:
  - "[[MOC-SymbioLink]]"
  - "[[ADR-001-Perimetro-Docker-Zero-Trust-y-Storage-S3]]"
  - "[[ADR-003-Rol-DML-de-Aplicacion-y-Nomenclatura-BD]]"
  - "[[05-persistencia-seguridad-db]]"
---

# ADR-004: Gestión modular de variables de entorno por microservicio

> [!IMPORTANT]
> Un archivo monolítico `.env` en la raíz viola el principio de **Mínimo Privilegio (Least Privilege)** y **Zero-Trust**: expone credenciales de bases de datos, buckets S3 y tokens de todos los servicios a cada proceso individual, y complica el despliegue desacoplado en plataformas como **Coolify** o contenedores Docker independientes.

## Contexto
En fases iniciales, el monorepo utilizaba un único `.env` en la raíz para arrancar dependencias locales en Docker Compose y ejecutar migraciones DBA (`infra/scripts`). Sin embargo, al iniciar el desarrollo del Hito 2 y proyectar el despliegue en contenedores/Coolify:
1. Cada microservicio en `apps/` es una unidad autónoma con su propio runtime (Java 21, Python 3.12, Node.js NestJS, Angular 21).
2. Según [[ADR-003-Rol-DML-de-Aplicacion-y-Nomenclatura-BD]], cada microservicio debe conectarse a PostgreSQL utilizando exclusivamente su rol DML restringido (`<servicio>_app_user`), sin conocer las URLs de propietario (`neondb_owner`) ni las contraseñas de otros servicios.
3. El API Gateway necesita las URLs de Redis (Layerbase Cloud) y de enrutamiento a downstream services, pero no debe tener credenciales de bases de datos relacionales ni de S3.
4. `ms-media` necesita acceso a Neon Storage S3, pero ningún otro servicio debe tener acceso a dichas credenciales de bucket.

## Decisión
Se establece una arquitectura desacoplada de configuración de variables de entorno:

1. **`.env` Raíz (Ámbito de Orquestación & DBA):**
   - Se mantiene exclusivamente para orquestación de infraestructura compartida (`infra/docker/docker-compose.yml`) y ejecución de scripts de migración y verificación (`infra/scripts/apply-migrations.mjs`).
   - Contiene los endpoints propietarios de NeonDB para administración y puertos perimetrales.

2. **`.env.example` Dedicado por Microservicio (`apps/<servicio>/.env.example`):**
   - Cada uno de los 8 servicios cuenta con su plantilla `.env.example`:
     - `apps/symbiolink-api-gateway/.env.example`: Puerto 3000, CORS, Redis Layerbase TCP/REST, throttling, downstream routing y clave pública JWT (comentada hasta el Hito 3).
     - `apps/symbiolink-ms-identity/.env.example`: Puerto 8081, Spring Datasource para `identity_app_user`, HikariCP, Redis JTI blacklist, RabbitMQ y par de claves asimétricas RSA (comentado hasta el Hito 3).
     - `apps/symbiolink-ms-profile/.env.example`: Puerto 8082, Spring Datasource para `profile_app_user`, HikariCP, RabbitMQ y clave pública JWT (comentada hasta el Hito 3).
     - `apps/symbiolink-ms-plan/.env.example`: Puerto 8000, Django Secret Key, NeonDB para `plan_app_user`, RabbitMQ y clave pública JWT (comentada hasta el Hito 3).
     - `apps/symbiolink-ms-media/.env.example`: Puerto 8001, Django Secret Key, NeonDB para `media_app_user`, credenciales Neon Storage S3, límites de tamaño/MIME y RabbitMQ.
     - `apps/symbiolink-ms-template/.env.example`: Puerto 3001, URI MongoDB Atlas `symbiolink_template_db`, RabbitMQ y clave pública JWT (comentada hasta el Hito 3).
     - `apps/symbiolink-ms-analytics/.env.example`: Puerto 3002, NeonDB para `analytics_app_user`, RabbitMQ cola de ingesta y clave pública JWT (comentada hasta el Hito 3).
     - `apps/symbiolink-web-client/.env.example`: Puertos 4200 (CSR) y 4000 (SSR), URL del API Gateway.
   - **Placeholders, no endpoints reales:** las plantillas usan `<host>`, `<cluster-host>` y `<s3-endpoint-host>`. Los endpoints concretos de Neon, Atlas, Layerbase y S3 se inyectan por entorno; el repositorio no los versiona.

3. **Gobernanza Git y Seguridad:**
   - La regla `.env` y `.env.*` ignora recursivamente cualquier archivo de secretos en subcarpetas.
   - La negación `!.env.example` re-incluye las plantillas documentadas a cualquier profundidad. No hace falta una regla adicional: verificado con `git check-ignore -v apps/symbiolink-ms-media/.env.example`, que resuelve a `.gitignore:40:!.env.example`.
   - Cada desarrollador o pipeline de CI/CD (Coolify) inyecta las variables en el directorio de cada servicio o como Environment Variables en la plataforma.

## Consecuencias
- **Positivas:**
  - Cumplimiento estricto de Zero-Trust y Least Privilege.
  - Compatibilidad directa con despliegues independientes en Coolify (cada aplicación en Coolify se configura únicamente con sus propias variables de entorno).
  - Facilidad de ejecución local individual (ej. `./mvnw spring-boot:run` en `ms-identity` leyendo su propio `.env` local).
- **Negativas / Compromisos:**
  - Los desarrolladores que ejecuten servicios fuera de Docker deben copiar el `.env` en los directorios de los servicios que deseen levantar localmente.
  - Al usar placeholders, cada entorno necesita completar el endpoint real: la plantilla documenta **qué** variable existe, no **dónde** está el servidor. Los endpoints de desarrollo quedan en el `.env` local (ignorado por git) y en la configuración de Coolify.

## Verificación
- `git check-ignore` confirma que `.env` está ignorado y `.env.example` versionado en todas las profundidades.

## Navegación
[[MOC-SymbioLink]] · [[ADR-001-Perimetro-Docker-Zero-Trust-y-Storage-S3]] · [[ADR-003-Rol-DML-de-Aplicacion-y-Nomenclatura-BD]] · [[Especificacion-DDL-Bases-de-Datos]]
