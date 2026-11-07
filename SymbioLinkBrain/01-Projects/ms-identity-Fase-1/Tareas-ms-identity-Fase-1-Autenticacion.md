---
title: "Tareas: ms-identity Fase 1 — Registro, Autenticación y Outbox"
type: project
status: done
tags:
  - project/sprint-01
  - project/fase-1
  - service/ms-identity
  - sdd/tasks
aliases:
  - "Tareas ms-identity Fase 1"
date: 2026-11-07
updated: 2026-11-07
owner: "Marcelo"
related:
  - "[[Spec-ms-identity-Fase-1-Autenticacion]]"
  - "[[Plan-ms-identity-Fase-1-Autenticacion]]"
  - "[[ADR-011-ms-identity-Argon2id-JWT-RS256-Blacklist-y-Outbox]]"
  - "[[Sprint-01-identidad-planes-diseno-componentes]]"
---

# Tareas: ms-identity Fase 1

## Definition of Done común
`./mvnw clean verify` en verde (unitarios + ArchUnit + integración con Testcontainers) con **0 warnings** de compilador (`-Xlint:all -Werror`); `node infra/scripts/check-infra-guardrails.mjs` en 10/10; funciones ≤ 20 líneas y complejidad ≤ 8; commits `<type>(identity): …` sin atribución.

## Mapa de hitos
| Hito | Commit | Estado |
| :--- | :--- | :--- |
| A | `infra(identity): add redis and testcontainers, drop unused flyway and mapstruct` · `test(identity): add integration test base, architecture rules and rfc 9457 handler` | ✅ |
| B | `feat(identity): add account domain with state pattern, lockout and refresh sessions` | ✅ |
| C | `feat(identity): map the identity ddl and add argon2id, rs256 and redis adapters` | ✅ |
| D | `feat(identity): register accounts atomically with a transactional outbox` | ✅ |
| E | `feat(identity): log in with rs256 tokens and rotate refresh sessions` | ✅ |
| F | `feat(identity): revoke tokens on logout and relay the outbox to rabbitmq` | ✅ |
| G | `infra(identity): add the ms-identity image` · `docs(brain): record ADR-011 and the ms-identity phase 1 spec, plan and tasks` | ✅ |

## Hito A — Dependencias, base de integración y errores
- [x] **A.1** `pom.xml`: + Redis, Testcontainers, Awaitility, JaCoCo; − Flyway y MapStruct; `-Xlint:all,-processing,-serial -Werror`.
- [x] **A.2** `IntegrationTestBase`/`TestInfrastructure`: contenedores perezosos, DDL oficial, app como `identity_app_user`, broker con `definitions.json`, par RSA temporal; se salta sin Docker.
- [x] **A.3** `ArchitectureTest` (2 reglas), `ProblemCode`, `GlobalExceptionHandler`, `SecurityConfig` + `GatewayIdentityFilter`, `/health`.

## Hito B — Dominio
- [x] **B.1** VO (`Email`, `AccountId`, hashes), `Account` + State, `LoginAttempts`, `RefreshSession`/`SessionLifetime`, puertos y excepciones.

## Hito C — Persistencia y criptografía
- [x] **C.1** Entidades espejo del DDL, mapper, adaptadores JPA/JDBC (outbox con `MANDATORY`).
- [x] **C.2** `Argon2PasswordHasherAdapter`, `RsaJwtAdapter`, `PemKeyLoader`, `SecureRefreshTokenGenerator`, `RedisTokenBlacklistAdapter`.

## Hitos D–F — Casos de uso
- [x] **D** Registro + endpoint + carrera de 2 y 6 hilos (un `201`, el resto `409`).
- [x] **E** Login (bloqueo 5/15 min/423, sin enumeración) y refresh (rotación + detección de reutilización).
- [x] **F** Logout (blacklist fail-closed) y relay (confirms + `mandatory`, planificado con `@Scheduled`).

## Hito G — Imagen y documentación
- [x] **G.1** `Dockerfile` (2 etapas, JRE 27 alpine, usuario `app` uid 10001) y `.dockerignore`.
- [x] **G.2** Spec, Plan, Tareas, [[ADR-011-ms-identity-Argon2id-JWT-RS256-Blacklist-y-Outbox]], canvas y actualización del MOC, Sprint 01, catálogo REST y Fase 1.
- [ ] **G.3** Servicio `ms-identity` en `docker-compose.yml` y `MS_IDENTITY_URL` en el gateway: rama `feat/ms-identity-docker-compose-service`, apilada sobre las imágenes del gateway (PR propio).

## Evidencia
135 tests (unitarios, ArchUnit e integración con Postgres/RabbitMQ/Redis reales), 0 fallos, 0 omitidos.
SonarQube local (Community 26.11): Reliability **A**, Security **A**, Maintainability **A**, 0 issues, 0 hotspots, 95 % de cobertura, 0 % de duplicación. Recorrido E2E con el compose real a través del gateway (registro → plan BASICO → login → logout → 401): ver el PR del servicio en el compose.

---
[[Spec-ms-identity-Fase-1-Autenticacion]] · [[Plan-ms-identity-Fase-1-Autenticacion]] · [[MOC-SymbioLink]]
