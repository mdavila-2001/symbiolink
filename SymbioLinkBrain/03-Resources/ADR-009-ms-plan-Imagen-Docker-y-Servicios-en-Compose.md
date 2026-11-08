---
title: "ADR-009: ms-plan como una imagen Docker y tres servicios en el compose"
type: adr
status: accepted
tags:
  - architecture/docker
  - service/ms-plan
  - security/zero-trust
  - infra/compose
aliases:
  - "ADR-009"
date: 2026-11-07
updated: 2026-11-07
related:
  - "[[MOC-SymbioLink]]"
  - "[[ADR-001-Perimetro-Docker-Zero-Trust-y-Storage-S3]]"
  - "[[ADR-004-Gestion-Variables-Entorno-Microservicios]]"
  - "[[ADR-007-ms-plan-Dominio-Inmutable-Strategy-e-Inbox-Idempotente]]"
  - "[[ADR-008-ms-plan-Cambio-de-Plan-con-Outbox-Transaccional-y-Relay]]"
  - "[[Spec-ms-plan-Fase-4-Cambio-de-Plan]]"
---

# ADR-009: `ms-plan` como una imagen Docker y tres servicios en el compose

> [!IMPORTANT]
> `ms-plan` no es un solo proceso: son **tres** (web, consumer y relay) que comparten una imagen. Ninguno publica puertos al host; el único que escucha HTTP usa `expose: 8000` dentro de `internal-tier`.

## Contexto
Hasta ahora el compose solo tenía `rabbitmq` y `redis` (más `api-gateway` y `web-client`, que aún no tienen Dockerfile). El consumer de registros y el relay del outbox son comandos de Django que alguien debe mantener corriendo, y el Gateway necesita un destino para `/api/v1/plans/**`.

## Decisión
1. **Una imagen, tres procesos**, mismo `Dockerfile` y distinto `command`: `ms-plan` (gunicorn), `ms-plan-consumer` (`run_user_registered_consumer`) y `ms-plan-relay` (`run_outbox_relay`). Todos bajo el perfil `apps` y con `restart: unless-stopped` los dos workers.
2. **Imagen mínima y sin privilegios.** Dos etapas sobre `python:3.14-slim`; en la imagen final solo van las dependencias de ejecución (sin `pytest`, `mypy` ni `testcontainers`), usuario fijo `app` (uid 10001, sin shell ni home) y sin `tests/` ni `.env` (`.dockerignore`).
3. **Credenciales en `apps/symbiolink-ms-plan/.env`** (rol `plan_app_user`, ADR-003/004), cargadas con `env_file` y `required: false` para no romper un `docker compose up` que no use el perfil `apps`. El compose solo sobrescribe lo que cambia dentro de Docker: `AMQP_URL` (el broker es `rabbitmq`, no `localhost`), `DEBUG=False` y `ALLOWED_HOSTS`.
4. **`ALLOWED_HOSTS` incluye `ms-plan`.** El Gateway descarta la cabecera `Host` original al reenviar, así que `ms-plan` recibe `Host: ms-plan:8000`. La plantilla anterior (`localhost,127.0.0.1,api-gateway`) lo habría rechazado con un `400`.
5. **Gateway → `MS_PLAN_URL=http://ms-plan:8000`** en el compose.
6. **gunicorn con `--no-control-socket`.** Su socket de administración intenta crear `~/.gunicorn` y no es necesario ni deseable en un contenedor de solo lectura funcional.
7. **`pika` en `WARNING`.** A nivel INFO volcaba cada evento de socket y canal en el log del consumer.
8. **Healthcheck solo en el servicio web** (`GET /health`, sin base de datos). Los workers no hablan HTTP.

## Verificación
Se levantó el stack real del compose (con un Postgres desechable con el DDL oficial, sin tocar Neon) y se recorrió el flujo: registro por RabbitMQ → aprovisionamiento → `GET /plans/me` por la red interna con `Host: ms-plan:8000` → `upgrade` → `409` al repetirlo → `downgrade` → dos eventos entregados en orden (versión 1 y 2) en `profile.entitlements-changed.queue`. Después se desmontó todo.

## Consecuencias
**Positivas**
- El Gateway ya puede enrutar `/api/v1/plans/**`; la Tarea 3.1 (E2E) no depende de arrancar procesos a mano.
- Perímetro Zero-Trust intacto: sigue habiendo solo dos puertos publicados (3000 y 4200).

**Negativas / deuda**
- `docker compose build` construye la imagen tres veces (con caché, mismo resultado) porque cada servicio declara `build`.
- `api-gateway` y `web-client` no tenían Dockerfile cuando se escribió este ADR; ya lo tienen ([[ADR-010-Imagenes-de-Gateway-y-Web-Client-y-Perfil-Apps-Completo]]).
- El relay corre como una sola instancia; admite varias gracias a `SKIP LOCKED`, pero no se probó con réplicas.
- El consumer es un único proceso con `prefetch 1`: suficiente para el MVP, a revisar con carga.

## Diferido
- Dockerfiles de los demás microservicios.
- Réplicas y reinicios con backoff del consumer y el relay.

---
[[MOC-SymbioLink]] · [[ADR-001-Perimetro-Docker-Zero-Trust-y-Storage-S3]] · [[ADR-004-Gestion-Variables-Entorno-Microservicios]] · [[ADR-008-ms-plan-Cambio-de-Plan-con-Outbox-Transaccional-y-Relay]] · [[Spec-ms-plan-Fase-4-Cambio-de-Plan]]
