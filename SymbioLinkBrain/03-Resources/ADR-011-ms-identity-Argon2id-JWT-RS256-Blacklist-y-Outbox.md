---
title: "ADR-011: ms-identity — Argon2id, JWT RS256, blacklist en Redis y Outbox"
type: adr
status: accepted
tags:
  - architecture/identity
  - service/ms-identity
  - security/zero-trust
  - architecture/outbox
aliases:
  - "ADR-011"
date: 2026-11-07
updated: 2026-11-07
related:
  - "[[MOC-SymbioLink]]"
  - "[[ADR-002-Topologia-AMQP-Declarativa-y-Usuarios-Dev]]"
  - "[[ADR-003-Rol-DML-de-Aplicacion-y-Nomenclatura-BD]]"
  - "[[ADR-005-Gateway-Redis-Fail-Closed-y-Layerbase]]"
  - "[[Spec-ms-identity-Fase-1-Autenticacion]]"
  - "[[Seguridad-Zero-Trust-y-Anti-IDOR]]"
---

# ADR-011: `ms-identity` — Argon2id, JWT RS256, blacklist en Redis y Outbox

> [!IMPORTANT]
> `ms-identity` emite exactamente lo que el gateway verifica: RS256 con `sub`, `jti`, `role` y `exp`, y revoca escribiendo `jwt:blacklist:<jti>`. Cualquier cambio de claims o de clave debe hacerse a la vez en ambos servicios.

## Contexto
El gateway ya verifica tokens y consulta la lista negra, `ms-plan` y `ms-profile` ya consumen `identity.user.registered`, pero `ms-identity` solo era un scaffold. El DDL de identidad está congelado (sin columna `version`), el rol `identity_app_user` es solo DML y el gateway descarta cualquier error 4xx/5xx que no sea `application/problem+json`.

## Decisión
1. **Argon2id con el perfil mínimo de OWASP** (m = 19 MiB, t = 2, p = 1, sal de 16 bytes, hash de 32). Contraseña de 8 a 128 caracteres: solo longitud (NIST 800-63B), con tope para evitar DoS por hashing.
2. **Email normalizado** (`trim` + minúsculas) antes de cualquier consulta, porque `UNIQUE(email)` distingue mayúsculas. La carrera de registro se resuelve con esa restricción (`409`), no con un candado.
3. **JWT RS256**, access token de 900 s con `sub`, `jti` (UUID), `role`, `iat` y `exp`. Las claves PEM (PKCS#8 / SPKI, las del script `generate-jwt-keys.mjs`) se cargan al arrancar: si faltan, el servicio no levanta. Sin `iss`/`aud` (el gateway no los exige todavía).
4. **Refresh token opaco**: 256 bits de `SecureRandom`, base64url; en BD solo el SHA-256 hex. Viaja en el **cuerpo JSON** (no en cookie: el gateway no envía `Access-Control-Allow-Credentials`). Vida de 7 días con IP (`X-Client-IP` del gateway) y huella (`User-Agent`).
5. **Rotación con detección de reutilización**: cada token se canjea una vez (bloqueo de fila); presentar uno ya canjeado revoca todas las sesiones de la cuenta.
6. **Bloqueo por fuerza bruta**: 5 fallos consecutivos ⇒ `locked_until = +15 min`, contador a 0, `423` con `Retry-After`. Durante el bloqueo no se verifica la contraseña. Orden en login: *bloqueo → contraseña → estado*, de modo que una cuenta suspendida solo se revela a quien conoce su contraseña. Email inexistente y contraseña errónea dan la misma respuesta y gastan el mismo tiempo de hash.
7. **Logout fail-closed**: se verifica la firma del bearer, se exige `sub == X-Account-Id` (el gateway lo inyecta), se escribe `jwt:blacklist:<jti>` con TTL = vida restante **antes** de tocar la BD y después se revocan todas las sesiones de refresco. Si Redis no responde: `503`.
8. **Outbox transaccional**: `identity_infra.outbox_messages` se escribe con `Propagation.MANDATORY` en la misma transacción que la cuenta. La fila guarda el sobre completo del catálogo AMQP; `eventId` = id de la fila = `message_id`. El relay lee con `FOR UPDATE SKIP LOCKED`, publica con confirms y `mandatory` (un mensaje sin cola destino cuenta como fallo), marca `published_at` y, ante un fallo, suma `attempts` y corta el lote. Entrega *at-least-once*: los consumidores ya son idempotentes por `eventId`.
9. **Sin `@Version`**: el DDL no tiene `version` en `accounts`. Login y refresh serializan con `PESSIMISTIC_WRITE`; el registro con la restricción única. Desviación documentada de la Regla 02 §4.1.
10. **Errores RFC 9457** con `traceId` también en el `401` del filtro de seguridad; JSON de Jackson 3 (`tools.jackson`).
11. **Tests contra infraestructura real** como el rol DML (no superusuario) y con la topología oficial de RabbitMQ; se saltan sin Docker.

## Consecuencias
**Positivas**
- El flujo E2E (registro → plan BASICO + cuota de perfil → login → logout) ya tiene su primer eslabón.
- Un robo de refresh token se detecta y se contiene; la revocación del access token es inmediata para el gateway.

**Negativas / deuda**
- Si el cliente reintenta un `refresh` tras un fallo de red, el token ya está canjeado y se revoca toda la cadena: debe volver a iniciar sesión.
- El relay es un `@Scheduled` por instancia (admite varias gracias a `SKIP LOCKED`); sin backoff exponencial ni *dead outbox* tras N intentos.
- `iss`/`aud`, verificación de email (`PENDING_VERIFICATION`), `ROLE_MODERATOR` sin semilla, cookie HttpOnly (exige CORS con credenciales en el gateway) y `identity.user.suspended/reactivated` quedan para después.
- El gateway limita por `request.ip` sin `trust proxy`: tras un proxy todos los clientes comparten cupo y `X-Client-IP` no será la IP real.
- JaCoCo debe ser ≥ 0.8.16 para leer clases de Java 27.

## Diferido
Cookie de refresh, claims `iss`/`aud`, backoff del relay, imagen en el compose (rama `feat/ms-identity-docker-compose-service`).

---
[[MOC-SymbioLink]] · [[Spec-ms-identity-Fase-1-Autenticacion]] · [[ADR-005-Gateway-Redis-Fail-Closed-y-Layerbase]] · [[ADR-003-Rol-DML-de-Aplicacion-y-Nomenclatura-BD]]
