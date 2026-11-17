---
title: "Guía: E2E local del Sprint 01 con Docker Compose"
type: guide
status: active
tags:
  - testing/e2e
  - infra/docker
  - project/sprint-01
aliases:
  - "Guía E2E Sprint 01"
  - "Cómo correr el E2E"
date: 2026-11-07
updated: 2026-11-17
related:
  - "[[MOC-SymbioLink]]"
  - "[[ADR-014-Integracion-E2E-Proxy-SSR-ms-profile-en-Compose-y-Postgres-Desechable]]"
  - "[[Sprint-01-identidad-planes-diseno-componentes]]"
  - "[[Catalogo-Eventos-AMQP-RabbitMQ]]"
  - "[[Gobernanza-Convenciones-Codigo]]"
---

# Guía: E2E local del Sprint 01

Levanta el MVP completo (`web-client`, `api-gateway`, `ms-identity`, `ms-profile`, `ms-plan`, `ms-media` + RabbitMQ, Redis, MinIO y un Postgres desechable) y verifica el flujo de punta a punta. Decisiones y límites en [[ADR-014-Integracion-E2E-Proxy-SSR-ms-profile-en-Compose-y-Postgres-Desechable]].

> [!WARNING] Usa un checkout sin `.env` reales
> Compose carga `apps/*/.env` con `env_file` (puede traer credenciales de Neon). El override E2E los sobrescribe, pero lo más seguro es correr desde un worktree limpio: `git worktree add --detach ../symbiolink-e2e HEAD`.

## 1. Requisitos
Docker Desktop (Compose v2), Node ≥ 22 y, para el navegador, Chrome instalado y `yarn install` en `apps/symbiolink-web-client`.

## 2. Levantar
```bash
node infra/scripts/generate-jwt-keys.mjs        # keys/public.key y keys/private.key (gitignored)
docker compose --env-file infra/docker/e2e.env \
  -f infra/docker/docker-compose.yml -f infra/docker/docker-compose.e2e.yml \
  --profile apps up -d --build --wait
```
`--wait` espera todos los healthchecks. Solo `localhost:3000` (gateway) y `localhost:4200` (web-client) quedan publicados.

## 3. Verificar
| Qué | Comando | Esperado |
| :--- | :--- | :--- |
| Flujo de API (10 pasos + evidencia RabbitMQ/Redis) | `node infra/scripts/verify-sprint-01-e2e.mjs` | `10 paso(s), 0 con fallo` · exit 0 |
| Sin Docker (solo HTTP) | `node infra/scripts/verify-sprint-01-e2e.mjs --skip-docker-evidence` | pasos 6 y 10 `SKIP` |
| Sprint 02: subida de imágenes (`ms-media` + MinIO) y pasos pendientes | `node infra/scripts/verify-sprint-02-e2e.mjs` | `19 paso(s), 0 con fallo, 5 omitido(s)` · exit 0 (con `--strict-pending` los pendientes fallan) |
| Sprint 03: checkout mensual, capacidades PRO y pago fallido | `node infra/scripts/verify-sprint-03-e2e.mjs` | `8 paso(s), 0 con fallo` · exit 0 |
| Sprint 04: ciclo de vida de suscripción y administración | `node infra/scripts/verify-sprint-04-e2e.mjs` | `8 paso(s): 8 PASS, 0 FAIL, 0 SKIP · Flujo D: REST_E2E -> COMPLETO` · exit 0 |
| Navegador (Sprints 01, 03 y 04 + consola `/admin`) | `yarn --cwd apps/symbiolink-web-client e2e` | 13 pruebas verdes (`13/13`, requiriendo `E2E_ADMIN_EMAIL`/`E2E_ADMIN_PASSWORD` para moderación admin) |
| Lógica pura del runner y scripts | `node --test infra/scripts/*.test.mjs` | 81 pruebas verdes (81/81 PASS) |

Códigos de salida del runner: `0` correcto · `1` algún paso falló · `2` precondición (argumento inválido o gateway inalcanzable).

## 4. Qué prueba cada paso
1. **Registro** (Argon2id + outbox) → `201`.
2. **Login** → JWT RS256 con `sub`, `jti`, `role`, `exp`.
3. **`POST /profiles`** → `PENDING`. Si el evento `identity.user.registered` aún no llegó a `ms-profile`: `409 ERR_ENTITLEMENTS_NOT_READY_409` + `Retry-After`; el runner reintenta (máx. 6).
4. **`claim-username`** → `ACTIVE`; con un perfil ajeno → `403` (anti-IDOR).
5. **`GET /plans/me`** → `BASICO · 1 perfil · 5 enlaces` (`ms-plan` consumió el evento).
6. **RabbitMQ** → colas `plan.user-registered.queue` y `profile.user-registered.queue` con consumidor y sin mensajes; `symbiolink.dead-letter.queue` vacía.
7. **`upgrade` directo** → `403 ERR_DIRECT_UPGRADE_DISABLED_403` y la cuenta sigue en `BASICO` (desde el Sprint 03 PRO solo se obtiene por checkout; ese flujo lo cubre `verify-sprint-03-e2e.mjs`, ver [[ADR-016-ms-payments-Servicio-Aparte-Checkout-Alojado-y-Webhook]]).
8. **Logout** → `204`.
9. **Token revocado** → el gateway responde `401`.
10. **Redis** → `EXISTS jwt:blacklist:<jti>` = `1`.

## 4.1. `ms-media` y MinIO en el E2E
El override levanta también `ms-media` contra el Postgres desechable (`symbiolink_media_db`) y un **MinIO local**; el contenedor de un solo uso `e2e-minio-init` crea el bucket `symbiolink-media`. En producción el almacenamiento es Neon Storage: solo cambia `AWS_ENDPOINT_URL_S3` (ver [[Spec-ms-media-Fase-2-Procesamiento-Multimedia]]). La URL prefirmada que devuelve apunta a `http://minio:9000` y solo se abre dentro de la red de Docker.

El runner del Sprint 02 (`verify-sprint-02-e2e.mjs`) registra una cuenta, crea su perfil y recorre `POST /api/v1/media/upload` por el gateway: PNG nuevo (`201`), misma imagen y perfil (`200` deduplicada), misma imagen en otro perfil (`201`), GIF animado, PNG con transparencia como banner, tipo falsificado (`415`), formulario inválido (`422`), sin token (`401`), `X-Account-Id` falsificado ignorado y archivo sobre el límite (`413` o corte de conexión). Con Docker comprueba además el bucket de MinIO (objetos WebP, uno animado, URL prefirmada `200`, acceso anónimo `403`) y las filas de `media_core.media_assets`. Los pasos de enlaces (US-07a), fachada pública (US-07c) y analítica (US-08) están declarados como **pendientes**: salen `SKIP` y se activan al implementarlos. Opciones: `--skip-docker-evidence`, `--strict-pending`.

## 5. Problemas conocidos
- **`403 Origin not allowed`** al abrir `http://127.0.0.1:4200`: el origen debe estar en `CORS_ALLOWED_ORIGINS` (ya están `localhost` y `127.0.0.1` en `e2e.env`).
- **`429`** en ráfagas: el proxy comparte la IP del web-client; el override fija `THROTTLE_LIMIT=600`.
- **`ms-profile` tarda en estar `healthy`** (~40 s de `start_period`): usa `--wait`.
- **Claves ausentes**: Compose falla con "bind source path does not exist" (`create_host_path: false`); ejecuta el generador del paso 2.

## 6. Desmontar
```bash
docker compose --env-file infra/docker/e2e.env -f infra/docker/docker-compose.yml \
  -f infra/docker/docker-compose.e2e.yml --profile apps down -v --rmi local
rm -rf keys && git worktree remove --force ../symbiolink-e2e
```

---
[[MOC-SymbioLink]] · [[Flujo-E2E-Sprint-01.canvas]]
