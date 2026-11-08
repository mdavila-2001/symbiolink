---
title: "Spec: ms-identity Fase 1 — Registro, Autenticación y Outbox (US-03)"
type: spec
status: accepted
tags:
  - project/sprint-01
  - project/fase-1
  - service/ms-identity
  - sdd/spec
aliases:
  - "Spec ms-identity Fase 1"
  - "Tarea 1.3"
date: 2026-11-07
updated: 2026-11-07
owner: "Marcelo"
related:
  - "[[MOC-SymbioLink]]"
  - "[[Fase-1-Registro-y-Alta-Identity]]"
  - "[[Plan-ms-identity-Fase-1-Autenticacion]]"
  - "[[Tareas-ms-identity-Fase-1-Autenticacion]]"
  - "[[ADR-011-ms-identity-Argon2id-JWT-RS256-Blacklist-y-Outbox]]"
  - "[[Catalogo-Contratos-Endpoints-REST]]"
  - "[[Catalogo-Eventos-AMQP-RabbitMQ]]"
  - "[[Sprint-01-identidad-planes-diseno-componentes]]"
---

# Spec: ms-identity Fase 1 — Registro, Autenticación y Outbox

## 🎯 Objetivo
Implementar en `apps/symbiolink-ms-identity` (Java 27 + Spring Boot 4.1.1) la **Tarea 1.3** del [[Sprint-01-identidad-planes-diseno-componentes|Sprint 01]] (**US-03**, 8 pts): registro con Argon2id y Transactional Outbox, login con JWT RS256 y sesión de refresco, rotación del refresh token, logout con revocación inmediata en la lista negra de Redis y relay del outbox a RabbitMQ. Es el último eslabón del flujo E2E de la Tarea 3.1: `ms-plan` y `ms-profile` ya consumen `identity.user.registered`, pero nadie lo publicaba.

> [!IMPORTANT]
> El contrato JWT lo fija el gateway: solo `RS256`, claims `sub` (accountId), `jti`, `role` y `exp`, y blacklist `EXISTS jwt:blacklist:<jti>`. `ms-identity` firma exactamente eso (ver [[ADR-011-ms-identity-Argon2id-JWT-RS256-Blacklist-y-Outbox]]).

## 👤 Historias de usuario

### HU-ID1 (P1) — Registro atómico
Como visitante quiero crear una cuenta con email y contraseña para poder iniciar sesión.
- **AC-1.1** *Given* un email libre y una contraseña de 8 a 128 caracteres, *When* `POST /api/v1/auth/register`, *Then* `201` con `{accountId, email, role, status}`, la contraseña queda como hash `$argon2id$…` y, **en la misma transacción**, una fila `identity.user.registered` en `identity_infra.outbox_messages` con `published_at = NULL`.
- **AC-1.2** *Given* un email ya registrado (aunque cambie mayúsculas o espacios), *When* se registra de nuevo, *Then* `409 ERR_EMAIL_ALREADY_EXISTS_409` y no se crea ni cuenta ni evento. Dos registros simultáneos del mismo email: exactamente un `201` y el resto `409`.
- **AC-1.3** *Given* una contraseña débil o un email malformado, *Then* `422` (`ERR_WEAK_PASSWORD_422` / `ERR_VALIDATION_422`) sin efectos.

### HU-ID2 (P1) — Login y bloqueo
- **AC-2.1** *Given* una cuenta `ACTIVE`, *When* `POST /api/v1/auth/login` con credenciales válidas, *Then* `200 {accessToken, refreshToken, tokenType:"Bearer", expiresIn:900}`; el access token es RS256 con `sub`, `jti`, `role`, `iat`, `exp = +900 s`; en BD solo se guarda el SHA-256 del refresh token (7 días, con IP y huella).
- **AC-2.2** *Given* un email inexistente o una contraseña errónea, *Then* `401 ERR_INVALID_CREDENTIALS_401` con la **misma** respuesta (sin enumeración de usuarios).
- **AC-2.3** *Given* una cuenta `SUSPENDED`, *When* se presenta la contraseña correcta, *Then* `403 ERR_ACCOUNT_SUSPENDED_403` (con contraseña errónea sigue siendo `401`).
- **AC-2.4** *Given* 5 fallos consecutivos, *Then* la cuenta se bloquea 15 minutos: `423 ERR_ACCOUNT_LOCKED_423` + `Retry-After`, **sin verificar la contraseña**; un login correcto reinicia el contador.

### HU-ID3 (P1) — Rotación de refresh
- **AC-3.1** *Given* un refresh token vigente, *When* `POST /api/v1/auth/refresh`, *Then* `200` con un par nuevo; la sesión anterior queda con `revoked_at`.
- **AC-3.2** *Given* un token ya canjeado, caducado o inexistente, *Then* `401 ERR_INVALID_REFRESH_TOKEN_401`; si estaba **ya canjeado** (posible robo) se revocan todas las sesiones de la cuenta.

### HU-ID4 (P1) — Logout con revocación inmediata
- **AC-4.1** *Given* un access token válido (el gateway reenvía `Authorization` y `X-Account-Id`), *When* `POST /api/v1/auth/logout`, *Then* `204`, existe `jwt:blacklist:<jti>` en Redis con TTL en (0, 900] y las sesiones de refresco de la cuenta quedan revocadas.
- **AC-4.2** *Given* un token de otra cuenta, sin firma válida o sin `X-Account-Id`, *Then* `401 ERR_UNAUTHENTICATED_401`. Si Redis no responde: `503 ERR_SESSION_STORE_UNAVAILABLE_503` (fail-closed, como el gateway).

### HU-ID5 (P1) — Outbox relay
- **AC-5.1** *Given* mensajes pendientes, *When* corre el relay, *Then* cada uno se publica en `symbiolink.events.topic` con routing key `identity.user.registered` (confirms + `mandatory`, persistente), llega a `plan.user-registered.queue` y `profile.user-registered.queue` y se marca `published_at`. Un fallo suma `attempts` y deja el mensaje pendiente.

## 📐 Requisitos no funcionales
- Hexagonal de 4 capas; `domain/` sin Spring ni JPA (ArchUnit).
- Errores RFC 9457 (`type, title, status, detail, instance, code, timestamp, traceId`) con `application/problem+json` (el gateway descarta otros tipos).
- Rol de BD `identity_app_user` solo DML; el DDL (`01_symbiolink_identity_db.sql`) no se modifica.
- Funciones ≤ 20 líneas, complejidad ≤ 8, sin `null` entre capas, sin banderas booleanas, compilador con `-Xlint:all -Werror`.

## 🚫 Fuera de alcance
Verificación de email (`PENDING_VERIFICATION` existe pero el registro crea cuentas `ACTIVE`), `identity.user.suspended/reactivated`, cookie HttpOnly de refresh, `iss`/`aud` en el JWT, administración de cuentas (Fase 6), imagen en el compose (rama aparte, ver [[Tareas-ms-identity-Fase-1-Autenticacion]]).

## ✅ Aclaraciones resueltas (PO, 2026-11-07)
1. El refresh token viaja en el **cuerpo JSON**, no en cookie: el gateway no envía `Access-Control-Allow-Credentials`. Se corrige el catálogo REST.
2. Bloqueo: 5 fallos → 15 minutos → `423` con `Retry-After`.
3. Sin columna `version` en `accounts` (DDL congelado): bloqueos pesimistas en lugar de `@Version`.
4. Implementa Marcelo; Mario y SerresLegend revisan.

---
[[MOC-SymbioLink]] · [[Fase-1-Registro-y-Alta-Identity]] · [[Plan-ms-identity-Fase-1-Autenticacion]] · [[Tareas-ms-identity-Fase-1-Autenticacion]]
