---
title: "ADR-014: Integración E2E del Sprint 01 — proxy /api en el SSR, ms-profile en Compose y Postgres desechable"
type: adr
status: accepted
tags:
  - architecture/integration
  - testing/e2e
  - infra/docker
  - service/web-client
  - service/ms-profile
aliases:
  - "ADR-014"
  - "ADR E2E Sprint 01"
date: 2026-11-07
updated: 2026-11-07
related:
  - "[[MOC-SymbioLink]]"
  - "[[ADR-001-Perimetro-Docker-Zero-Trust-y-Storage-S3]]"
  - "[[ADR-003-Rol-DML-de-Aplicacion-y-Nomenclatura-BD]]"
  - "[[ADR-005-Gateway-Redis-Fail-Closed-y-Layerbase]]"
  - "[[ADR-010-Imagenes-de-Gateway-y-Web-Client-y-Perfil-Apps-Completo]]"
  - "[[ADR-011-ms-identity-Argon2id-JWT-RS256-Blacklist-y-Outbox]]"
  - "[[ADR-012-web-client-Sesion-con-Signals-Interceptores-RFC-9457-y-Guard]]"
  - "[[ADR-013-ms-profile-Identidad-por-Cabecera-y-Cuota-No-Lista]]"
  - "[[Guia-E2E-Local-Compose-Sprint-01]]"
  - "[[Sprint-01-identidad-planes-diseno-componentes]]"
---

# ADR-014: Integración E2E del Sprint 01

> [!IMPORTANT]
> Por primera vez los cinco componentes del Sprint 01 (`web-client`, `api-gateway`, `ms-identity`, `ms-plan`, `ms-profile`) corren **juntos** con sus imágenes reales y el flujo registro → plan → perfil → upgrade → logout se verifica de punta a punta, sin stubs y sin tocar Neon.

## Contexto
Cada servicio se probó aislado (Testcontainers) y el web-client solo contra un stub de `ms-profile`. Faltaban tres cosas para la Tarea 3.1 del [[Sprint-01-identidad-planes-diseno-componentes|Sprint 01]]:

1. `ms-profile` no tenía imagen ni servicio en el Compose, y el gateway no sabía dónde estaba (`MS_PROFILE_URL` caía en `localhost:8082`, inalcanzable desde su contenedor).
2. La imagen del web-client compila con `apiBaseUrl = '/api/v1'` (relativo, "mismo origen que el gateway") pero su servidor SSR **no tenía proxy**: dentro del Compose el navegador recibía el HTML de Angular en vez de la API. El E2E de la Tarea 2.2 no lo vio porque usó `ng serve` (URL absoluta).
3. El Compose no trae base de datos: cada servicio lee Neon desde `apps/<svc>/.env`, así que probar el stack exigía credenciales reales.

## Decisión
1. **`ms-profile` entra al perfil `apps`**: `Dockerfile` idéntico al de `ms-identity` (JDK 27 → JRE 27 alpine, usuario `app:10001`, `EXPOSE 8082`), `expose` sin publicar puertos y healthcheck en `/actuator/health` (es lo único que su `SecurityConfig` deja en `permitAll`; no existe `/health`). No monta claves: confía en `X-Account-Id`/`X-User-Role` que inyecta el gateway ([[ADR-013-ms-profile-Identidad-por-Cabecera-y-Cuota-No-Lista]]). El gateway recibe `MS_PROFILE_URL=http://ms-profile:8082`.
2. **Proxy `/api/*` en el servidor SSR del web-client** (`src/server/api-proxy.adapter.ts`, sin dependencias; `fetch` global con cuerpo en streaming). Va **antes** de `express.static` y del renderizado, reenvía `Authorization`, `Origin`, `Content-Type`, devuelve tal cual estado, `Retry-After`, `Location` y problem+json, y responde `502 ERR_API_GATEWAY_UNREACHABLE_502` (contrato RFC 9457 completo) si el gateway cae. Destino: `API_GATEWAY_URL` (Compose: `http://api-gateway:3000`). El navegador solo habla con su origen: **sin CORS** y sin exponer cabeceras. Se descartó una configuración en tiempo de ejecución (más código Angular y CORS cruzado) y limitar el E2E a `ng serve` (no prueba la imagen).
3. **Postgres desechable para el E2E** (`infra/docker/docker-compose.e2e.yml` + `e2e.env`): `postgres:16-alpine` en `tmpfs` que crea las 3 bases, aplica los **DDL oficiales** (`infra/database/migrations/01-03`) y da contraseña a los `*_app_user` (rol DML restringido, [[ADR-003-Rol-DML-de-Aplicacion-y-Nomenclatura-BD]]). Las variables de `ms-identity`, `ms-profile` y `ms-plan` se sobrescriben por mapa (`environment` gana a `env_file`). `e2e.env` contiene solo valores de prueba.
4. **Runner como contrato vivo** (`infra/scripts/verify-sprint-01-e2e.mjs`, lógica pura en `sprint-01-e2e-flow.mjs` con 19 tests `node --test`): 10 pasos por el gateway, evidencia opcional de RabbitMQ (colas `user-registered` con consumidor y vacías, dead-letter vacía) y Redis (`jwt:blacklist:<jti>`). Códigos de salida 0/1/2. Más un spec de navegador con Playwright (`apps/symbiolink-web-client/e2e`, Chrome instalado) que entra por `:4200`.
5. **Healthcheck del Postgres por TCP y con el seed del plan**: durante `initdb` el servidor temporal solo escucha en el socket, y un `pg_isready` local daría "sano" antes de abrir el puerto 5432; los servicios Spring (Hikari falla rápido) arrancarían contra una base que aún no existe.

## Consecuencias
**Positivas**
- `docker compose … --profile apps up --wait` levanta el MVP completo y `node infra/scripts/verify-sprint-01-e2e.mjs` lo valida en segundos; solo `3000` y `4200` tocan el host.
- Se probó por primera vez la carrera real "evento aún no consumido": `POST /profiles` respondió `409 ERR_ENTITLEMENTS_NOT_READY_409` y el reintento con `Retry-After` pasó al segundo intento.
- #34 (`Access-Control-Expose-Headers`) deja de ser necesario para el navegador del Compose y sigue siendo correcto para clientes de otro origen.

**Negativas / deuda**
- **Rate limit**: tras el proxy, el gateway ve siempre la IP del contenedor web-client (60/min compartidos entre todos los usuarios); el override E2E sube `THROTTLE_LIMIT` a 600. Pendiente: `trust proxy` / `X-Forwarded-For` en el gateway.
- **`Origin` reenviado**: el navegador lo envía incluso en POST del mismo origen, así que `CORS_ALLOWED_ORIGINS` debe contener el origen público (`localhost` y `127.0.0.1` en `e2e.env`); cualquier otro host recibe 403 del gateway.
- `ms-profile` sigue sin `GET` ni consumidor de `plan.entitlements.changed`: tras un upgrade `POST /profiles` aplica aún la cuota BÁSICA, y `GET /public/profiles/*` (ruta pública del gateway) termina en 401 de `ms-profile`.
- `ms-template` no está en el Compose (depende de MongoDB Atlas) y su rama aún no tiene PR; su ADR-006 colisiona con el del web-client y el de `ms-profile` (este último pasó a ADR-013).
- El E2E crea cuentas nuevas cada vez; en el stack desechable no importa, pero no debe apuntarse a Neon.

## Diferido
CI que levante el Compose (hoy solo corre `infra-guardrails`), `trust proxy` en el gateway, GET de perfiles y consumo de `entitlements-changed`, `ms-template` en el perfil `apps`.

---
[[MOC-SymbioLink]] · [[Guia-E2E-Local-Compose-Sprint-01]] · [[Flujo-E2E-Sprint-01.canvas]]
