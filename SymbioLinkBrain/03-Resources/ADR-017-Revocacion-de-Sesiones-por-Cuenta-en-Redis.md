---
title: "ADR-017: Revocación de sesiones por cuenta en Redis y defensa en profundidad para rutas admin"
type: adr
status: accepted
tags:
  - architecture/identity
  - architecture/gateway
  - service/ms-identity
  - security/zero-trust
  - infra/redis
aliases:
  - "ADR-017"
date: 2026-11-16
updated: 2026-11-17
related:
  - "[[MOC-SymbioLink]]"
  - "[[ADR-005-Gateway-Redis-Fail-Closed-y-Layerbase]]"
  - "[[ADR-011-ms-identity-Argon2id-JWT-RS256-Blacklist-y-Outbox]]"
  - "[[Sprint-04-ciclo-de-vida-de-suscripcion-y-administracion]]"
  - "[[Fase-6-Administracion-Moderacion-y-Templates]]"
  - "[[Catalogo-Contratos-Endpoints-REST]]"
  - "[[Catalogo-Eventos-AMQP-RabbitMQ]]"
  - "[[Flujo-Suspension-y-Revocacion-ADR-017.canvas]]"
---

# ADR-017: Revocación de sesiones por cuenta en Redis y defensa en profundidad para rutas `admin`

> [!IMPORTANT]
> Estado: **`accepted`** (verificado y aceptado en el cierre técnico del Sprint 04 el 2026-11-17; ver [[Sprint-04-ciclo-de-vida-de-suscripcion-y-administracion]]).
> El API Gateway no se conecta a RabbitMQ (Regla 04). Para que la suspensión administrativa de una cuenta (`US-16`) invalide de inmediato los access tokens vigentes sin esperar a sus 900 s de expiración natural, `ms-identity` escribe en Redis una marca de bloqueo por cuenta con TTL igual a la vida máxima del access token, y el `JwtAuthGuard` del Gateway la verifica junto con el `jti`.

---

## Contexto

1. En `ms-identity` ([[ADR-011-ms-identity-Argon2id-JWT-RS256-Blacklist-y-Outbox]]), los access tokens JWT RS256 son *stateless* con una vida máxima (`exp - iat`) de **900 segundos** (15 minutos), mientras que las sesiones de refresco se almacenan en `identity_core.refresh_sessions`.
2. El logout individual revoca el access token actual escribiendo `jwt:blacklist:<jti>` en Redis y revoca las sesiones de refresco de la cuenta en PostgreSQL. Sin embargo, cuando un administrador suspende a otro usuario (`PATCH /api/v1/admin/users/:id/suspend`), el administrador **no posee** el `jti` de los access tokens que ese usuario tenga activos en sus dispositivos.
3. El API Gateway tiene prohibido por arquitectura (Regla 04 y test `no-rabbitmq.spec.ts`) suscribirse a colas AMQP, pero ya mantiene una conexión directa y *fail-closed* a Redis ([[ADR-005-Gateway-Redis-Fail-Closed-y-Layerbase]]).

---

## Decisión

### 1. Clave de bloqueo por cuenta en Redis y TTL
- **Clave:** `jwt:account:blocked:<accountId>` (donde `<accountId>` es el UUID en minúsculas del claim `sub` del JWT).
- **Valor:** `"1"`.
- **TTL:** **900 segundos** (igual a `jwt.access-token-ttl-seconds`, la vida máxima de cualquier access token emitido por `ms-identity`).
  - *Justificación del TTL:* una vez que la cuenta está en estado `SUSPENDED` en `identity_core.accounts` y sus `refresh_sessions` activas han sido revocadas, `ms-identity` rechaza cualquier nuevo `login` o `refresh` con `403 ERR_ACCOUNT_SUSPENDED_403`. Por tanto, pasados 900 segundos desde el instante de la suspensión, ningún access token emitido antes de la suspensión puede seguir vivo porque su propio claim `exp` ya habrá vencido. La clave en Redis se limpia sola sin acumular memoria permanente.

### 2. Quién escribe y quién borra (`ms-identity`)
- **Al suspender (`PATCH /api/v1/admin/users/:id/suspend`):**
  1. En una transacción con bloqueo `PESSIMISTIC_WRITE` sobre `identity_core.accounts`:
     - Verifica que `actorAccountId != targetAccountId` (un administrador no puede suspenderse a sí mismo → `409 ERR_CANNOT_SUSPEND_SELF_409`).
     - Si la cuenta ya estaba `SUSPENDED`, la operación es idempotente (`200 OK`, sin duplicar evento en el Outbox).
     - Si estaba `ACTIVE`, transiciona a `SUSPENDED`, revoca todas las `refresh_sessions` activas de la cuenta y registra `identity.user.suspended` en `identity_infra.outbox_messages`.
  2. Escribe `SET jwt:account:blocked:<accountId> "1" EX 900` en Redis.
  3. **Orden y fallo cerrado (*fail-closed*):** igual que en `LogoutUseCase` (ADR-011 §7), la escritura en Redis se ejecuta dentro del límite transaccional antes del commit definitivo; si Redis no responde (`DataAccessException`), se lanza `TokenBlacklistUnavailableException` (`503 ERR_SESSION_STORE_UNAVAILABLE_503`) y la transacción JPA hace *rollback*, evitando dejar una cuenta marcada como suspendida con tokens aún aceptados por el Gateway.
- **Al reactivar (`PATCH /api/v1/admin/users/:id/reactivate`):**
  1. Bajo `PESSIMISTIC_WRITE`, si la cuenta estaba `SUSPENDED`, pasa a `ACTIVE` y escribe `identity.user.reactivated` en `identity_infra.outbox_messages` (idempotente si ya estaba `ACTIVE`).
  2. Ejecuta `DEL jwt:account:blocked:<accountId>` en Redis (si falla Redis, `503` con rollback para mantener consistencia).

### 3. Quién lee y cómo se minimiza la latencia (`api-gateway`)
- El `JwtAuthGuard` del API Gateway ya invoca a Redis por cada petición privada para comprobar `jwt:blacklist:<jti>`.
- Para no añadir un segundo viaje de red (*round-trip*) contra Layerbase Redis, `TokenBlacklist` comprueba **ambas claves en un único comando `EXISTS` multiclave** (soportado por Redis >= 3.0.3):
  ```
  EXISTS jwt:blacklist:<jti> jwt:account:blocked:<sub_accountId>
  ```
- Si el entero devuelto por `EXISTS` es `> 0`, el Gateway rechaza la petición con `401 Unauthorized` (`ProblemDetails` RFC 9457) sin reenviarla al microservicio aguas arriba.
- Si Redis no responde o excede el timeout de 1 s, el Gateway falla cerrado con `503 Service Unavailable`, idéntico a [[ADR-005-Gateway-Redis-Fail-Closed-y-Layerbase]].

### 4. Defensa en profundidad para `/api/v1/admin/**`
- En el API Gateway, toda ruta cuyo path normalizado comience con `/api/v1/admin/` exige en el propio `JwtAuthGuard` que `identity.role === 'ROLE_ADMIN'`. Si el token es válido pero su rol es distinto (p. ej. `ROLE_USER`), el Gateway responde `403 Forbidden` (RFC 9457) sin contactar al microservicio.
- Cada microservicio (`ms-identity`, `ms-plan`, `ms-template`) vuelve a verificar la cabecera `X-User-Role: ROLE_ADMIN` en su propia capa de seguridad (Zero-Trust).

---

## Consecuencias

**Positivas**
- **Cero latencia extra en el Gateway:** `EXISTS key1 key2` se resuelve en el mismo viaje TCP/TLS que ya existía en ADR-005.
- **Revocación inmediata:** ningún token emitido antes de la suspensión puede usarse tras el `200 OK` de `suspend`.
- **Autolimpieza:** el TTL de 900 s evita claves huérfanas en Redis.
- **Respeto estricto a Regla 04:** el Gateway sigue 100 % libre de dependencias AMQP/RabbitMQ.

**Negativas / Compromisos**
- Si Redis cae, un administrador no puede ejecutar suspensiones ni reactivaciones hasta que Redis recupere disponibilidad (`503` fail-closed).

---

## Puntos resueltos en el Sprint 04 (T-04.1)

1. **Privacidad en el listado de cuentas (`GET /api/v1/admin/users`):** para cumplir el DoD de T-04.8 (*"Ningún dato sensible —hash, correo completo— en logs ni en la respuesta del listado"*), el endpoint devuelve el correo enmascarado (`maskedEmail`, p. ej. `v***a@symbiolink.io`) junto con `accountId`, `role`, `status` y `createdAt`.
2. **Alcance de T-04.11 (`PATCH /api/v1/admin/plans/:tier/limits`):** el contrato queda especificado en el catálogo REST; conforme a la cláusula de capacidad del Sprint 04, su implementación en `ms-plan` y edición en `web-client` (`AdminPlansTabComponent` hoy solo lectura) se trasladan formalmente al [[Sprint-05-personalizacion-estadisticas-y-cierre|Sprint 05]] sin bloquear el avance de `US-16`.

---

## Navegación
[[MOC-SymbioLink]] · [[ADR-005-Gateway-Redis-Fail-Closed-y-Layerbase]] · [[ADR-011-ms-identity-Argon2id-JWT-RS256-Blacklist-y-Outbox]] · [[Sprint-04-ciclo-de-vida-de-suscripcion-y-administracion]] · [[Flujo-Suspension-y-Revocacion-ADR-017.canvas]]
