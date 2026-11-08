---
title: "Plan: Alta Inicial de Perfil en ms-profile (Fase 1)"
type: project
status: accepted
tags:
  - project/sprint-01
  - project/fase-1
  - service/ms-profile
  - sdd/plan
aliases:
  - "Plan ms-profile Fase 1"
date: 2026-11-06
updated: 2026-11-06
owner: "Sebastián"
branch: "feat/ms-profile-fase-1-alta-inicial"
related:
  - "[[Spec-ms-profile-Fase-1-Alta-Inicial]]"
  - "[[Tareas-ms-profile-Fase-1-Alta-Inicial]]"
  - "[[ADR-013-ms-profile-Identidad-por-Cabecera-y-Cuota-No-Lista]]"
  - "[[Flujo-Alta-Perfil-ms-profile-Fase-1.canvas]]"
  - "[[Sprint-01-identidad-planes-diseno-componentes]]"
  - "[[MOC-SymbioLink]]"
---

# 🛠️ Plan de Implementación: `ms-profile` Fase 1

**Rama:** `feat/ms-profile-fase-1-alta-inicial` (desde `dev`) · **Spec:** [[Spec-ms-profile-Fase-1-Alta-Inicial]] · **Tareas:** [[Tareas-ms-profile-Fase-1-Alta-Inicial]] · **Ventana:** Hito 2 del sprint (Días 7-12)

> [!IMPORTANT]
> Regla spec-kit: **solo se tocan los archivos listados en el Blast Radius**. Si aparece la necesidad de otro archivo, se detiene la tarea y se actualiza esta nota antes de seguir.

## 1. Resumen
Tres capacidades sobre el scaffold vacío de `apps/symbiolink-ms-profile`: (1) consumer idempotente que proyecta la cuota `BASICO`, (2) `CreateProfileUseCase` con `SELECT ... FOR UPDATE` sobre `entitlements_projections`, (3) `ClaimUsernameUseCase` con anti-IDOR `(id, accountId)`. Las tablas ya existen en `infra/database/migrations/02_symbiolink_profile_db.sql` y la topología AMQP en `infra/rabbitmq/definitions.json`: el servicio solo las **usa**.

## 2. Contexto técnico
| Ítem | Valor |
| :--- | :--- |
| Lenguaje / framework | Java 27, Spring Boot 4.1.1 (Web, Validation, Security, Data JPA, AMQP, Actuator) |
| Paquete raíz | `org.mdavila2001.symbiolinkmsprofile` (decisión PO) |
| Persistencia | NeonDB `symbiolink_profile_db`, esquemas `profile_core` / `profile_infra`, rol `profile_app_user` (DML). `ddl-auto=none`, Flyway apagado |
| Mensajería | `profile.user-registered.queue` (routing `identity.user.registered`), DLX `symbiolink.events.dlx` |
| Identidad | Cabecera `X-Account-Id` (UUID) inyectada por el Gateway ([[ADR-013-ms-profile-Identidad-por-Cabecera-y-Cuota-No-Lista]]) |
| Tests | JUnit 5 + AssertJ + Mockito, ArchUnit 1.5.1, **Testcontainers** (PostgreSQL 16 con el DDL real + RabbitMQ) |
| Calidad | SonarQube A, 0 warnings, reglas 00/02/06/09 |

## 3. Constitution Check
| Gate | Cómo se cumple | Estado |
| :--- | :--- | :--- |
| Dominio sin Spring/JPA (regla 02 §2) | `ArchitectureTest` (ArchUnit) falla el build si `..domain..` importa `org.springframework..` o `jakarta.persistence..` | ✅ |
| Factory Method + State (regla 02 §3.1-3.2) | `Profile.createPending(...)` / `Profile.restore(...)`; `PendingState`, `ActiveState`, `SuspendedState` | ✅ |
| `@Version` (regla 02 §4.1) | `ProfileJpaEntity.version` | ✅ |
| Bloqueo pesimista (regla 02 §4.2) | `@Lock(PESSIMISTIC_WRITE)` sobre la fila de `entitlements_projections` de la cuenta (no hay tabla de cuentas en este servicio; la Fase 1 lo fija así en [[Fase-1-Registro-y-Alta-Identity]]) | ✅ |
| Anti-IDOR (regla 02 §4.3) | Lecturas/mutaciones por `findByIdAndAccountId`; no existe método por `id` solo | ✅ |
| RFC 9457 (regla 00) | `GlobalExceptionHandler` con `ProblemDetail` + `code` | ✅ |
| Idempotencia de consumers ([[Catalogo-Eventos-AMQP-RabbitMQ]]) | `inbox_events` en la misma transacción | ✅ |
| DB-per-service / DML only (regla 05) | Sin migraciones en el servicio; tests aplican el DDL oficial | ✅ |
| Strategy para límites de plan (regla 02 §3.4) | **Desviación justificada**, ver §8 | ⚠️ |

## 4. Diseño

### 4.1 Flujo
```mermaid
sequenceDiagram
    autonumber
    participant Rabbit as RabbitMQ
    participant L as UserRegisteredListener
    participant P as ProvisionEntitlementsUseCase
    participant GW as API Gateway
    participant C as ProfileController
    participant CP as CreateProfileUseCase
    participant CU as ClaimUsernameUseCase
    participant DB as profile_db

    Rabbit->>L: identity.user.registered
    L->>P: UserRegisteredEvent
    P->>DB: inbox_events existe? (si: ack y fin)
    P->>DB: INSERT inbox_events + entitlements_projections BASICO (1 tx)
    GW->>C: POST /api/v1/profiles (X-Account-Id)
    C->>CP: CreateProfileCommand
    CP->>DB: SELECT entitlements ... FOR UPDATE
    CP->>DB: COUNT profiles WHERE account_id
    CP->>DB: INSERT profile PENDING
    GW->>C: POST /api/v1/profiles/{id}/claim-username
    C->>CU: ClaimUsernameCommand
    CU->>DB: SELECT profile WHERE id AND account_id
    CU->>DB: UPDATE username, status=ACTIVE (version++)
```
Versión espacial: [[Flujo-Alta-Perfil-ms-profile-Fase-1.canvas]].

### 4.2 Contratos HTTP
| Endpoint | Request | Éxito | Errores (`code`) |
| :--- | :--- | :--- | :--- |
| `POST /api/v1/profiles` | `{ "displayName"?: string(1..128) }` | `201` + `Location` + `ProfileResponse` | `401 ERR_UNAUTHENTICATED_401`, `403 ERR_PROFILE_QUOTA_403`, `409 ERR_ENTITLEMENTS_NOT_READY_409` (+`Retry-After: 5`), `422 ERR_VALIDATION_422` |
| `POST /api/v1/profiles/{id}/claim-username` | `{ "username": string }` | `200` + `ProfileResponse` | `401`, `403 ERR_PROFILE_ACCESS_DENIED_403`, `409 ERR_USERNAME_TAKEN_409`, `409 ERR_INVALID_STATE_409`, `422 ERR_USERNAME_INVALID_422` |

`ProfileResponse = { id, username|null, displayName, status }`. `username` nulo solo existe en la respuesta JSON, nunca en el dominio (`Optional<Username>`).

### 4.3 Decisiones de detalle
- **ID del perfil:** `UUID.randomUUID()` (respaldado por `SecureRandom`, regla 06) generado en el dominio antes de persistir; el `DEFAULT gen_random_uuid()` del DDL queda como respaldo.
- **Username:** `trim` + `toLowerCase(Locale.ROOT)` y validación con el mismo regex del `CHECK` del DDL. Carrera de unicidad: pre-chequeo `existsByUsername` + captura de `DataIntegrityViolationException` sobre `uk_profiles_username` → `UsernameAlreadyTakenException`.
- **Consumer:** `@RabbitListener(queues = "${rabbitmq.queue.user-registered}")` sin declarar colas/bindings (vienen de `definitions.json`). `Jackson2JsonMessageConverter` con `FAIL_ON_UNKNOWN_PROPERTIES=false`. Retry de listener 3 intentos + `default-requeue-rejected=false` → DLX. Payload inválido → `AmqpRejectAndDontRequeueException`.
- **Proyección ya existente** (p. ej. reentrega con otro `eventId`): `INSERT ... ON CONFLICT (account_id) DO NOTHING`; no se pisa una cuota que en el futuro llegue por `plan.entitlements.changed`.
- **Seguridad:** `SecurityFilterChain` stateless, CSRF desactivado (API sin cookies), `/actuator/health` público, `/api/v1/profiles/**` autenticado. `GatewayIdentityFilter` (`OncePerRequestFilter`) crea un `AuthenticatedAccount(accountId, role)`; el controller lo recibe con `@AuthenticationPrincipal`.
- **Transacciones:** `@Transactional` en los casos de uso (capa application). El dominio no conoce transacciones.

## 5. Blast Radius (archivos)
Base `apps/symbiolink-ms-profile/src/main/java/org/mdavila2001/symbiolinkmsprofile/` = `‹main›`; tests en `‹test›` (mismo paquete bajo `src/test/java`).

### 5.1 Crear
| Capa | Archivos |
| :--- | :--- |
| `‹main›/domain/model/` | `ProfileId.java`, `AccountId.java`, `Username.java`, `DisplayName.java`, `ProfileStatus.java`, `Profile.java`, `Entitlements.java` |
| `‹main›/domain/state/` | `ProfileState.java`, `PendingState.java`, `ActiveState.java`, `SuspendedState.java` |
| `‹main›/domain/port/` | `ProfileRepository.java`, `EntitlementsRepository.java` |
| `‹main›/domain/exception/` | `ProfileDomainException.java`, `ProfileLimitReachedException.java`, `EntitlementsNotReadyException.java`, `ProfileAccessDeniedException.java`, `UsernameAlreadyTakenException.java`, `InvalidUsernameException.java`, `InvalidStateTransitionException.java` |
| `‹main›/application/dto/` | `CreateProfileCommand.java`, `ClaimUsernameCommand.java`, `UserRegisteredEvent.java`, `ProfileView.java` |
| `‹main›/application/port/` | `ProcessedEventRepository.java` |
| `‹main›/application/usecase/` | `ProvisionEntitlementsUseCase.java`, `CreateProfileUseCase.java`, `ClaimUsernameUseCase.java` |
| `‹main›/infrastructure/persistence/` | `ProfileJpaEntity.java`, `ProfileJpaRepository.java`, `EntitlementsProjectionJpaEntity.java`, `EntitlementsProjectionJpaRepository.java`, `InboxEventJpaEntity.java`, `InboxEventJpaRepository.java`, `ProfilePersistenceMapper.java` |
| `‹main›/infrastructure/adapter/` | `JpaProfileRepositoryAdapter.java`, `JpaEntitlementsRepositoryAdapter.java`, `JpaProcessedEventRepositoryAdapter.java` |
| `‹main›/infrastructure/config/` | `SecurityConfig.java`, `GatewayIdentityFilter.java`, `AuthenticatedAccount.java`, `AmqpConfig.java` |
| `‹main›/presentation/controller/` | `ProfileController.java` |
| `‹main›/presentation/messaging/` | `UserRegisteredListener.java` |
| `‹main›/presentation/dto/` | `CreateProfileRequest.java`, `ClaimUsernameRequest.java`, `ProfileResponse.java` |
| `‹main›/presentation/handler/` | `GlobalExceptionHandler.java`, `ProblemCode.java` |
| `‹test›/` | `ArchitectureTest.java`, `support/IntegrationTestBase.java`, `domain/model/UsernameTest.java`, `domain/model/ProfileTest.java`, `domain/model/EntitlementsTest.java`, `application/usecase/ProvisionEntitlementsUseCaseTest.java`, `application/usecase/CreateProfileUseCaseTest.java`, `application/usecase/ClaimUsernameUseCaseTest.java`, `infrastructure/adapter/JpaRepositoryAdaptersTest.java`, `infrastructure/config/GatewayIdentityFilterTest.java`, `presentation/messaging/UserRegisteredListenerTest.java`, `presentation/controller/ProfileControllerTest.java`, `presentation/controller/CreateProfileConcurrencyTest.java` |
| `src/test/resources/` | `application-test.properties` |

### 5.2 Modificar
| Archivo | Cambio |
| :--- | :--- |
| `apps/symbiolink-ms-profile/pom.xml` | **Dependencias nuevas (test):** `spring-boot-testcontainers`, `testcontainers-junit-jupiter`, `testcontainers-postgresql`, `testcontainers-rabbitmq` (versiones del BOM de Spring Boot 4; confirmar coordenadas 2.x en A.1) |
| `src/main/resources/application.properties` y `.example` | Retry del listener (`spring.rabbitmq.listener.simple.retry.*`, `default-requeue-rejected=false`), `management.endpoints.web.exposure.include=health` |
| `‹test›/SymbiolinkMsProfileApplicationTests.java` | Extiende `IntegrationTestBase` para que `contextLoads` arranque con contenedores |

### 5.3 Borrar
Ninguno. `SymbiolinkMsProfileApplication.java` no cambia.

### 5.4 Vault (writeback)
[[Sprint-01-identidad-planes-diseno-componentes]] (Tarea 2.3), [[Catalogo-Contratos-Endpoints-REST]] (nuevos códigos `409/422`), [[Fase-1-Registro-y-Alta-Identity]], [[MOC-SymbioLink]].

## 6. Compatibilidad y regresiones
- El servicio parte vacío: no hay comportamiento previo que romper. El único test existente (`contextLoads`) se mantiene y pasa a usar contenedores.
- No se toca el Gateway, el DDL ni `definitions.json`; los tests cargan **esos mismos archivos** para detectar deriva (`ddl-auto=validate` solo en perfil `test`).
- `infra/scripts/check-infra-guardrails.mjs` debe seguir en verde (el `.env.example` no cambia de claves).

## 7. Riesgos
| Riesgo | Impacto | Mitigación |
| :--- | :--- | :--- |
| Docker no disponible en la máquina de Sebastián o en CI | Tests de integración no corren | Verificar Docker en A.1; los unitarios no dependen de Docker; anotar `@Testcontainers(disabledWithoutDocker = true)` solo como último recurso y dejarlo visible en el PR |
| Coordenadas de Testcontainers 2.x distintas a las asumidas | Build roto | Resolver con el BOM de Boot 4.1.1 en A.1 antes de escribir tests |
| `ms-identity` (US-03, Mario) no publica el evento a tiempo | No hay E2E real en G.1 | Smoke publicando el evento a mano en RabbitMQ con el payload del catálogo |
| Codificación del DDL (comentarios no UTF-8) al montarlo en el contenedor | Init de Postgres falla | Probar en A.1; si falla, levantar issue para normalizar a UTF-8 (cambio de infra fuera de este plan) |
| Contratos del catálogo cambian (`409 ENTITLEMENTS_NOT_READY`) y el frontend no lo sabe | Mario/Marcelo no manejan el caso | Publicar en [[Catalogo-Contratos-Endpoints-REST]] y avisar en la daily |

## 8. Complexity Tracking (desviaciones)
| Desviación | Por qué | Alternativa descartada |
| :--- | :--- | :--- |
| Sin `PlanLimitStrategy` por tier (regla 02 §3.4) | La cuota llega **como datos** en la proyección (`max_profiles`); en Fase 1 no hay comportamiento distinto por tier. Una estrategia por tier duplicaría los números que ya manda `ms-plan` (KISS/YAGNI, [[Diseno-Simple-Anti-Sobreingenieria-Ponytail]]) | `FreePlanLimitStrategy`/`ProPlanLimitStrategy` con límites fijos: dos fuentes de verdad. Se reevalúa en `US-07` cuando aparezcan reglas de downgrade por tier |

## 🔗 Navegación
- [[Spec-ms-profile-Fase-1-Alta-Inicial]] · [[Tareas-ms-profile-Fase-1-Alta-Inicial]] · [[ADR-013-ms-profile-Identidad-por-Cabecera-y-Cuota-No-Lista]] · [[Sprint-01-identidad-planes-diseno-componentes]] · [[MOC-SymbioLink]]
