---
title: "Plan: ms-identity Fase 1 — Registro, Autenticación y Outbox"
type: project
status: accepted
tags:
  - project/sprint-01
  - project/fase-1
  - service/ms-identity
  - sdd/plan
aliases:
  - "Plan ms-identity Fase 1"
date: 2026-11-07
updated: 2026-11-07
owner: "Marcelo"
branch: "feat/ms-identity-fase-1-auth-outbox"
related:
  - "[[Spec-ms-identity-Fase-1-Autenticacion]]"
  - "[[Tareas-ms-identity-Fase-1-Autenticacion]]"
  - "[[ADR-011-ms-identity-Argon2id-JWT-RS256-Blacklist-y-Outbox]]"
  - "[[02-java-spring-ddd-hexagonal]]"
  - "[[Especificacion-DDL-Bases-de-Datos]]"
  - "[[ADR-003-Rol-DML-de-Aplicacion-y-Nomenclatura-BD]]"
  - "[[Seguridad-Zero-Trust-y-Anti-IDOR]]"
---

# Plan: ms-identity Fase 1

## Resumen
Spring Boot 4.1.1 / Java 27 hexagonal (`domain`, `application`, `infrastructure`, `presentation`) sobre `identity_core` e `identity_infra`. Flujo: ver [[Flujo-Autenticacion-ms-identity-Fase-1.canvas]].

## Contexto técnico
| Tema | Decisión |
| :--- | :--- |
| Persistencia | JPA para `accounts` y `refresh_sessions`; JDBC (`JdbcClient`) para el outbox (casts `jsonb` y `FOR UPDATE SKIP LOCKED`). `ddl-auto=none` en producción y `validate` en tests. |
| Contraseñas | Argon2id (`Argon2PasswordEncoder` de Spring Security + BouncyCastle) con perfil mínimo OWASP: m=19 MiB, t=2, p=1, sal de 16 bytes. |
| JWT | jjwt 0.13, RS256, claves PEM PKCS#8/SPKI cargadas al arrancar (fail-fast). |
| Refresh | 256 bits de `SecureRandom` en base64url; en BD solo el SHA-256 hex. |
| Blacklist | `StringRedisTemplate`, clave `jwt:blacklist:<jti>`, TTL = vida restante del token. |
| Mensajería | `RabbitTemplate` con confirms correlados, `mandatory` y callback de devoluciones; sin declarar topología. |
| Tests | Testcontainers: `postgres:16-alpine` con el DDL oficial (la app conecta como `identity_app_user`), `rabbitmq:3.13-management-alpine` con `definitions.json` real y `redis:7.4-alpine`. Se **saltan** sin Docker. |

## Constitution Check
- [x] Dominio sin Spring/JPA (ArchUnit) · [x] puertos sin prefijo `I` · [x] `Optional`/Special Case en vez de `null` entre capas (los `null` de columnas quedan en el mapper) · [x] sin booleanos-bandera · [x] RFC 9457 · [x] secretos solo por entorno · [x] `SecureRandom` para tokens.
- **Desviación 1 (Regla 02 §4.1):** `accounts` no tiene columna `version` y el DDL está congelado → sin `@Version`; se serializa con `PESSIMISTIC_WRITE` (login/refresh) y `UNIQUE(email)` (registro).
- **Desviación 2 (Regla 02 §3):** constructores de casos de uso con 4–5 dependencias inyectadas (los métodos cumplen ≤ 3 parámetros).

## Diseño
- **Registro:** `Email.of` (trim + minúsculas) → política de contraseña → `existsByEmail` → hash → `save` (la carrera se resuelve con `uk_accounts_email` → 409) → `outbox.enqueue` con `Propagation.MANDATORY`. `eventId` = id de la fila = `message_id` AMQP.
- **Login:** orden *bloqueo → contraseña → estado*; cuenta inexistente gasta el mismo tiempo de hash (señuelo). `noRollbackFor = InvalidCredentialsException` para que el contador de fallos se confirme.
- **Refresh:** `findByTokenHashForUpdate`; reutilización ⇒ `revokeAllActive` (con `noRollbackFor`).
- **Logout:** verifica la firma, exige `sub == X-Account-Id`, escribe la blacklist **antes** que la BD y falla cerrado.
- **Relay:** `lockPendingBatch` (SKIP LOCKED) → publicar → `markPublished`; el primer fallo corta el lote.

## Blast Radius
Solo `apps/symbiolink-ms-identity` y el vault. Se retiraron del `pom.xml` Flyway, `flyway-test` y MapStruct (sin uso) y se añadieron Redis, Testcontainers, Awaitility y JaCoCo 0.8.16 (0.8.14 no soporta clases Java 27). El servicio en el compose va en una rama aparte, apilada sobre las imágenes del gateway.

## Riesgos
| Riesgo | Mitigación |
| :--- | :--- |
| `jjwt-jackson` (Jackson 2) junto a Jackson 3 de Boot 4 | Conviven (paquetes distintos); verificado por los tests de firma y verificación. |
| El contador de fallos se pierde si se revierte la transacción | `noRollbackFor` + test de integración del bloqueo al 5.º intento. |
| Reintento legítimo tras un fallo de red dispara la revocación por reutilización | Aceptado (más seguro); el cliente vuelve a iniciar sesión. |

---
[[Spec-ms-identity-Fase-1-Autenticacion]] · [[Tareas-ms-identity-Fase-1-Autenticacion]] · [[MOC-SymbioLink]]
