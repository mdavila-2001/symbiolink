---
title: "Guía: Desarrollo Local Consistente (9 Servicios, Semillas) y Paridad con Producción"
type: guide
status: active
tags:
  - infra/docker
  - testing/e2e
  - architecture/zero-trust
  - devops/parity
aliases:
  - "Guía Desarrollo Local Equipo"
  - "Paridad Local y Producción"
date: 2026-11-17
updated: 2026-11-19
related:
  - "[[MOC-SymbioLink]]"
  - "[[ADR-001-Perimetro-Docker-Zero-Trust-y-Storage-S3]]"
  - "[[ADR-014-Integracion-E2E-Proxy-SSR-ms-profile-en-Compose-y-Postgres-Desechable]]"
  - "[[Guia-E2E-Local-Compose-Sprint-01]]"
---

# 🐳 Guía de Desarrollo Local para el Equipo y Paridad con Producción

> [!IMPORTANT] Objetivo de esta guía
> Garantizar que los **4 integrantes del equipo** ejecuten exactamente la **misma topología de contenedores, DDL oficiales, semillas y pruebas** que lo desplegado en producción, sin depender de credenciales cloud compartidas ni configuraciones manuales aisladas.

---

## 1. Arranque en 4 comandos (`local-stack.mjs`)

Desde la raíz del monorepo (Docker Engine / Docker Desktop y Node ≥ 22):

```bash
# 1. Genera keys/ JWT si faltan y levanta los 9 servicios + PostgreSQL + MongoDB rs0 + MinIO + Redis + RabbitMQ
node infra/scripts/local-stack.mjs up

# 2. Siembra de forma idempotente admin (ROLE_ADMIN), cuenta BASICO y cuenta PRO con enlaces, avatar WebP y visitas
node infra/scripts/local-stack.mjs seed

# 3. Ejecuta guardrails y todos los runners E2E de API (Sprint 01 al 05)
node infra/scripts/local-stack.mjs verify

# 4. Limpia contenedores, red y volúmenes desechables
node infra/scripts/local-stack.mjs down
```

> [!NOTE] Nota para Windows con Docker dentro de WSL2
> `local-stack.mjs` detecta automáticamente si `docker` corre directo en el host o vía `wsl docker`. Si usas Docker Engine directamente dentro de WSL2 (sin Docker Desktop), mantén una terminal WSL abierta mientras usas el navegador en Windows para evitar que la VM se suspenda por inactividad.

---

## 2. Semillas disponibles en todo arranque local

### 2.1. Semillas de catálogo (automáticas en `up`)
- **PostgreSQL (`e2e-pg`, DDL `01..05, 07`):** 3 planes (`BASICO`, `PRO`, `ENTERPRISE`), políticas iniciales de temas (`minimal`, `dark`, `creator`, `professional`) y roles DML mínimos (`*_app_user`).
- **MongoDB Replica Set `rs0` (`e2e-mongo`, script `06`):** validación `$jsonSchema`, índices y los 4 temas fundacionales en `symbiolink_template_db`.
- **RabbitMQ (`definitions.json`):** virtual host `/symbiolink`, exchanges (`symbiolink.events.topic`, `symbiolink.events.dlx`), colas y `symbiolink.dead-letter.queue`.

### 2.2. Cuentas demo y administrador (idempotentes con `seed`)

| Rol / Plan | Correo | Contraseña | Perfil público | Uso en pruebas |
| :--- | :--- | :--- | :--- | :--- |
| **`ROLE_ADMIN`** | `admin@symbiolink.local` | `AdminSymbio!2026` | — | Consola `/admin` (moderación, templates, límites). |
| **Creator `BASICO`** | `basico@symbiolink.local` | `DemoSymbio!2026` | `/demo-basico` | Cuota `1 perfil / 5 enlaces`, bloqueo `403` en funciones PRO. |
| **Creator `PRO`** | `pro@symbiolink.local` | `DemoSymbio!2026` | `/demo-pro` | Avatar WebP en MinIO, marca oculta, tema `creator`, enlaces y visitas. |

---

## 3. Matriz de paridad: Entorno Local vs. Producción

El archivo base [`docker-compose.yml`](file:///infra/docker/docker-compose.yml) representa la arquitectura real desplegada (Coolify). El override [`docker-compose.e2e.yml`](file:///infra/docker/docker-compose.e2e.yml) **no cambia imágenes, puertos ni reglas Zero-Trust**: únicamente sustituye las dependencias gestionadas de nube por contenedores locales equivalentes.

| Componente | Producción (Coolify + Cloud) | Local / E2E (`local-stack.mjs`) | Paridad técnica |
| :--- | :--- | :--- | :--- |
| **9 microservicios** | Multi-stage Dockerfiles no-root | Exactamente los mismos 9 Dockerfiles | **100 % idénticos** |
| **Perímetro de red** | Solo `3000` (Gateway) y `4200` (Web) | Solo `3000` y `4200` (`ports:`), resto `expose:` | **100 % idéntico** |
| **6 PostgreSQL** | NeonDB (schemas `*_core` / `*_infra`, rol DML) | `e2e-pg` (`postgres:16-alpine`) con `01..05, 07` y roles DML | Mismo esquema, permisos e índices |
| **MongoDB** | Atlas Replica Set + `$jsonSchema` | `e2e-mongo` (`mongo:7 --replSet rs0`) + script `06` | Transacciones multi-documento reales |
| **Almacenamiento S3** | Neon Storage S3 (bucket privado, SigV4) | MinIO local (`e2e-minio-init`) + ruta estable `/api/v1/media/files/...` + descarga firmada 900s | Persistencia estable vía proxy `ms-media` sin caducidad en perfil |
| **Redis y RabbitMQ** | Layerbase Redis + RabbitMQ gestionado | `redis:7.4-alpine` + `rabbitmq:3.13` con `definitions.json` | Misma blacklist JTI, rate limit y bindings |

---

[[MOC-SymbioLink]] · [[Guia-E2E-Local-Compose-Sprint-01]] · [[ADR-001-Perimetro-Docker-Zero-Trust-y-Storage-S3]]
