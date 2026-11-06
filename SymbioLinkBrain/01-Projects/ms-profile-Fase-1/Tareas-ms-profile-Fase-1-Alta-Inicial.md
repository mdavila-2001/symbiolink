---
title: "Tareas: Alta Inicial de Perfil en ms-profile (Fase 1)"
type: project
status: active
tags:
  - project/sprint-01
  - project/fase-1
  - service/ms-profile
  - sdd/tasks
aliases:
  - "Tareas ms-profile Fase 1"
  - "Tarea 2.3 Sebastián"
date: 2026-11-06
updated: 2026-11-06
owner: "Sebastián"
related:
  - "[[Spec-ms-profile-Fase-1-Alta-Inicial]]"
  - "[[Plan-ms-profile-Fase-1-Alta-Inicial]]"
  - "[[Sprint-01-identidad-planes-diseno-componentes]]"
  - "[[MOC-SymbioLink]]"
---

# ✅ Tareas: `ms-profile` Fase 1 (Tarea 2.3 · Sebastián)

> [!IMPORTANT]
> Se ejecuta **una subtarea a la vez** (spec-kit `/implement`): se escribe el test primero (TDD), se implementa, se corre la verificación y recién entonces se marca `[x]`. Si algo obliga a tocar un archivo fuera del [[Plan-ms-profile-Fase-1-Alta-Inicial#5. Blast Radius (archivos)|Blast Radius]], se detiene y se actualiza el plan.

## 📐 DoD común (aplica a TODA subtarea)
Además de su DoD propio, ninguna subtarea está hecha si no cumple:
1. Test escrito antes del código y en verde; ningún test previo roto ni borrado.
2. Funciones ≤ 20 líneas, ≤ 3 parámetros, complejidad cognitiva ≤ 8, sin flags booleanos, sin `null` en dominio.
3. 0 warnings del compilador, sin literales repetidos ni números mágicos (constantes con nombre).
4. Nombres según regla 09 (`PascalCase.java`, tests `*Test.java`).
5. `./apps/symbiolink-ms-profile/mvnw -f apps/symbiolink-ms-profile/pom.xml clean test` en verde.
6. Commit Conventional (`feat(profile): ...`, `test(profile): ...`) en `feat/ms-profile-fase-1-alta-inicial`.

## 🗺️ Mapa de hitos
| Hito | Día(s) del sprint | Entrega | Depende de |
| :--- | :---: | :--- | :--- |
| **A** Base técnica | 7 | Testcontainers, esqueleto hexagonal, seguridad por cabecera, RFC 9457 | — |
| **B** Dominio puro | 7-8 | VOs, agregado `Profile` + State, `Entitlements`, puertos | A.2 |
| **C** Persistencia | 8-9 | Entidades JPA, repositorios con `FOR UPDATE`, adaptadores | B, A.1 |
| **D** Consumer idempotente | 9 | `profile.user-registered.queue` → proyección `BASICO` | C |
| **E** CreateProfile | 10 | `POST /api/v1/profiles` con bloqueo pesimista | C, A.3, A.4 |
| **F** ClaimUsername | 11 | `POST /api/v1/profiles/{id}/claim-username` anti-IDOR | E |
| **G** Cierre | 12 | Smoke E2E, quality gates, PR y writeback al vault | D, E, F |

---

## 📍 Hito A: Base técnica del servicio (Día 7)
**DoD del hito:** el servicio arranca en tests contra PostgreSQL y RabbitMQ reales, rechaza peticiones sin identidad con RFC 9457 y el build falla si el dominio importa Spring/JPA.
**Criterio de aceptación del hito:** *Given* Docker activo *When* `mvnw clean test` *Then* pasan `contextLoads`, `ArchitectureTest` y `GatewayIdentityFilterTest`.

- [x] **A.1 Testcontainers y base de integración** · `pom.xml`, `support/IntegrationTestBase.java`, `application-test.properties`, `SymbiolinkMsProfileApplicationTests.java`
  - **DoD:** dependencias de test declaradas sin versión (BOM de Boot 4.1.1) y coordenadas confirmadas; `IntegrationTestBase` levanta `postgres:16` montando `infra/database/migrations/02_symbiolink_profile_db.sql` como init script y `rabbitmq:4-management`, y declara en test el exchange `symbiolink.events.topic`, la cola `profile.user-registered.queue` (con `x-dead-letter-exchange`) y la DLQ; perfil `test` con `ddl-auto=validate`; Docker verificado en la máquina.
  - **Criterio de aceptación:** *Given* Docker activo *When* corre `SymbiolinkMsProfileApplicationTests` *Then* el contexto arranca y las tablas `profile_core.profiles`, `profile_core.entitlements_projections` y `profile_infra.inbox_events` existen.
- [x] **A.2 Esqueleto hexagonal + ArchUnit** · `ArchitectureTest.java`
  - **DoD:** paquetes `domain`, `application`, `infrastructure`, `presentation` creados; reglas: `domain` no depende de `org.springframework..`, `jakarta.persistence..` ni de otras capas; `application` no depende de `infrastructure` ni `presentation`.
  - **Criterio de aceptación:** *Given* una clase de prueba en `domain` que importe `org.springframework` *When* corre `ArchitectureTest` *Then* falla (se comprueba una vez y se retira la clase).
- [x] **A.3 Identidad por cabecera del Gateway** · `SecurityConfig.java`, `GatewayIdentityFilter.java`, `AuthenticatedAccount.java`, `GatewayIdentityFilterTest.java`
  - **DoD:** cadena stateless, CSRF desactivado, `/actuator/health` público, `/api/v1/profiles/**` autenticado; el filtro valida `X-Account-Id` como UUID y `X-User-Role` (por defecto `ROLE_USER`); 401 sale como `application/problem+json`. Decisión registrada en [[ADR-006-ms-profile-Identidad-por-Cabecera-y-Cuota-No-Lista]].
  - **Criterio de aceptación:** *Given* una petición sin `X-Account-Id` o con `X-Account-Id: abc` *When* llega a `/api/v1/profiles` *Then* `401` con `code = ERR_UNAUTHENTICATED_401`; *Given* un UUID válido *Then* el principal `AuthenticatedAccount` está disponible; *Given* `GET /actuator/health` sin cabeceras *Then* `200`.
- [x] **A.4 Manejador RFC 9457 base** · `GlobalExceptionHandler.java`, `ProblemCode.java`
  - **DoD:** `@RestControllerAdvice` que devuelve `ProblemDetail` con `type` (`https://errors.symbiolink.io/v1/<slug>`), `title`, `status`, `detail`, `instance` y propiedad `code`; validación Bean Validation → `422 ERR_VALIDATION_422`; excepción no controlada → `500` sin stack trace ni mensaje interno.
  - **Criterio de aceptación:** *Given* un cuerpo inválido *When* llega a un endpoint *Then* `422` `application/problem+json` con `code`; *Given* un `RuntimeException` inesperado *Then* `500` con `detail` genérico.

## 📍 Hito B: Dominio puro (Días 7-8)
**DoD del hito:** todo el modelo vive en `domain/` sin frameworks, cubierto por tests unitarios que no levantan Spring.
**Criterio de aceptación del hito:** *Given* `ArchitectureTest` y los tests de `domain/**` *When* corren *Then* todos pasan en < 1 s sin contexto Spring.

- [x] **B.1 Value Objects** · `ProfileId`, `AccountId`, `Username`, `DisplayName`, `UsernameTest`
  - **DoD:** `record` inmutables con validación en el constructor compacto; `Username.of(raw)` hace `trim` + `toLowerCase(Locale.ROOT)` y valida `^[a-z0-9_-]{3,30}$` (mismo regex que el `CHECK` del DDL) lanzando `InvalidUsernameException`; `DisplayName` 1..128, `DisplayName.defaultName()` = `Nuevo Perfil`; `ProfileId.newId()` usa `UUID.randomUUID()`.
  - **Criterio de aceptación:** *Given* `"  Seba_01 "` *Then* `seba_01`; *Given* `"ab"`, `"a b c"`, `"ñandú"` o 31 caracteres *Then* `InvalidUsernameException`.
- [x] **B.2 Agregado `Profile` + State Pattern** · `Profile`, `ProfileStatus`, `ProfileState`, `PendingState`, `ActiveState`, `SuspendedState`, `InvalidStateTransitionException`, `ProfileTest`
  - **DoD:** constructor privado; `Profile.createPending(accountId, displayName)` y `Profile.restore(...)` (factory methods); `username()` devuelve `Optional<Username>`; `claimUsername(Username)` delega en el estado: `Pending` asigna y pasa a `Active`, `Active`/`Suspended` lanzan `InvalidStateTransitionException`; sin `switch`/`if` de estado fuera de las clases de estado.
  - **Criterio de aceptación:** *Given* un perfil recién creado *Then* `status = PENDING` y sin username; *When* reclama `seba` *Then* `ACTIVE` con username `seba`; *When* reclama otra vez *Then* `InvalidStateTransitionException`.
- [x] **B.3 Cuota `Entitlements`** · `Entitlements`, `ProfileLimitReachedException`, `EntitlementsTest`
  - **DoD:** `record Entitlements(AccountId, int maxProfiles, int maxActiveLinks)` con `basicFor(accountId)` = (1, 5) usando constantes con nombre; `ensureCanCreateProfile(long currentProfiles)` lanza `ProfileLimitReachedException(maxProfiles)`.
  - **Criterio de aceptación:** *Given* `maxProfiles = 1` *When* `currentProfiles = 0` *Then* no lanza; *When* `currentProfiles = 1` *Then* `ProfileLimitReachedException` con el límite en el mensaje.
- [x] **B.4 Puertos y excepciones restantes** · `ProfileRepository`, `EntitlementsRepository`, `ProfileDomainException`, `EntitlementsNotReadyException`, `ProfileAccessDeniedException`, `UsernameAlreadyTakenException`
  - **DoD:** `ProfileRepository` expone solo `save`, `findByIdAndAccountId`, `countByAccountId`, `existsByUsername` (**ningún** método por id solo); `EntitlementsRepository` expone `findForUpdate(accountId): Optional<Entitlements>` y `createIfAbsent(Entitlements)`; todas las excepciones heredan de `ProfileDomainException` (unchecked, con mensaje).
  - **Criterio de aceptación:** *Given* la interfaz `ProfileRepository` *When* se revisa en el PR *Then* toda lectura recibe `ProfileId` **y** `AccountId`.

## 📍 Hito C: Persistencia (Días 8-9)
**DoD del hito:** los adaptadores JPA implementan los puertos contra el DDL real y el mapeo valida contra él.
**Criterio de aceptación del hito:** *Given* el contenedor con `02_symbiolink_profile_db.sql` *When* arranca el contexto con `ddl-auto=validate` *Then* no hay errores de mapeo y `JpaRepositoryAdaptersTest` pasa.

- [ ] **C.1 Entidades JPA + mapper** · `ProfileJpaEntity`, `EntitlementsProjectionJpaEntity`, `InboxEventJpaEntity`, `ProfilePersistenceMapper`
  - **DoD:** `@Table(schema = "profile_core" | "profile_infra")` explícito; `ProfileJpaEntity` con `@Version Long version`; mapper puro (sin MapStruct si no hace falta) dominio ⇄ JPA, incluido `Optional<Username>` ⇄ columna nullable; `created_at`/`updated_at` gestionados.
  - **Criterio de aceptación:** *Given* un `Profile` de dominio *When* se mapea a JPA y de vuelta *Then* es igual en id, accountId, username, displayName y status.
- [ ] **C.2 Repositorios Spring Data** · `ProfileJpaRepository`, `EntitlementsProjectionJpaRepository`, `InboxEventJpaRepository`
  - **DoD:** `findByIdAndAccountId`, `countByAccountId`, `existsByUsername`; `@Lock(LockModeType.PESSIMISTIC_WRITE)` en `findByAccountIdForUpdate`; inserción idempotente de proyección con `INSERT ... ON CONFLICT (account_id) DO NOTHING` (consulta nativa con esquema explícito).
  - **Criterio de aceptación:** *Given* un perfil de la cuenta A *When* se busca con `(idPerfil, cuentaB)` *Then* `Optional.empty()`.
- [ ] **C.3 Adaptadores + test de integración** · `JpaProfileRepositoryAdapter`, `JpaEntitlementsRepositoryAdapter`, `JpaProcessedEventRepositoryAdapter`, `ProcessedEventRepository` (puerto de application), `JpaRepositoryAdaptersTest`
  - **DoD:** adaptadores `@Component` que implementan los puertos; `DataIntegrityViolationException` sobre `uk_profiles_username` se traduce a `UsernameAlreadyTakenException` en el adaptador; test contra Testcontainers.
  - **Criterio de aceptación:** *Given* dos perfiles *When* el segundo guarda un username ya usado *Then* `UsernameAlreadyTakenException`; *Given* `createIfAbsent` dos veces para la misma cuenta *Then* 1 fila.

## 📍 Hito D: Consumer idempotente de `profile.user-registered.queue` (Día 9)
**DoD del hito:** un evento `identity.user.registered` deja la proyección `BASICO` exactamente una vez; los mensajes malos van a la DLQ.
**Criterio de aceptación del hito:** cumple AC-P1.1 a AC-P1.4 de [[Spec-ms-profile-Fase-1-Alta-Inicial]].

- [ ] **D.1 Contrato del evento + conversor** · `UserRegisteredEvent`, `AmqpConfig`
  - **DoD:** `record` con `eventId`, `eventType`, `occurredAt` y `payload.accountId` según [[Catalogo-Eventos-AMQP-RabbitMQ]]; `Jackson2JsonMessageConverter` ignorando campos desconocidos; **no** se declaran colas, exchanges ni bindings en código.
  - **Criterio de aceptación:** *Given* el JSON de ejemplo del catálogo *When* se deserializa *Then* `eventId` y `accountId` son UUID válidos.
- [ ] **D.2 `ProvisionEntitlementsUseCase`** · `ProvisionEntitlementsUseCase`, `ProvisionEntitlementsUseCaseTest`
  - **DoD:** `@Transactional`; si `eventId` ya está en inbox → no-op; si no, registra el `eventId` y `createIfAbsent(Entitlements.basicFor(accountId))` en la misma transacción.
  - **Criterio de aceptación:** *Given* el mismo evento procesado dos veces *Then* 1 fila en `inbox_events` y 1 en `entitlements_projections` con (1, 5, `BASICO`).
- [ ] **D.3 `UserRegisteredListener` + resiliencia** · `UserRegisteredListener`, `application.properties`(+`.example`), `UserRegisteredListenerTest`
  - **DoD:** `@RabbitListener(queues = "${rabbitmq.queue.user-registered}")`; payload sin `eventId`/`accountId` → `AmqpRejectAndDontRequeueException`; retry 3 intentos con backoff y `default-requeue-rejected=false`; log sin datos personales (no se loguea el email).
  - **Criterio de aceptación:** *Given* un mensaje publicado en `symbiolink.events.topic` con routing `identity.user.registered` *When* el listener lo consume *Then* aparece la proyección en ≤ 5 s (Awaitility o sondeo acotado); *Given* un mensaje `{"foo":1}` *Then* termina en `symbiolink.dead-letter.queue` y no hay fila nueva.

## 📍 Hito E: `CreateProfileUseCase` + `POST /api/v1/profiles` (Día 10)
**DoD del hito:** se crean perfiles `PENDING` sin superar la cuota, incluso con concurrencia.
**Criterio de aceptación del hito:** cumple AC-P2.1 a AC-P2.5 de la spec.

- [ ] **E.1 Caso de uso** · `CreateProfileCommand`, `ProfileView`, `CreateProfileUseCase`, `CreateProfileUseCaseTest`
  - **DoD:** `@Transactional`; orden fijo: `findForUpdate(accountId)` (vacío → `EntitlementsNotReadyException`) → `countByAccountId` → `ensureCanCreateProfile` → `Profile.createPending` → `save`; test unitario con dobles de los puertos.
  - **Criterio de aceptación:** *Given* sin proyección *Then* `EntitlementsNotReadyException`; *Given* (max 1, 1 perfil) *Then* `ProfileLimitReachedException`; *Given* (max 1, 0 perfiles) *Then* perfil `PENDING` guardado.
- [ ] **E.2 Endpoint REST** · `ProfileController`, `CreateProfileRequest`, `ProfileResponse`, `GlobalExceptionHandler` (mapeos), `ProfileControllerTest`
  - **DoD:** `POST /api/v1/profiles`, cuerpo opcional `{displayName}` con `@Size(max = 128)`; `201` + `Location`; mapeos `403 ERR_PROFILE_QUOTA_403`, `409 ERR_ENTITLEMENTS_NOT_READY_409` con `Retry-After: 5`; el `accountId` sale solo del principal, nunca del cuerpo.
  - **Criterio de aceptación:** *Given* `X-Account-Id` con proyección y sin perfiles *When* `POST /api/v1/profiles` *Then* `201`, `Location` y `status = PENDING`; *Given* la cuota llena *Then* `403` con el cuerpo del ejemplo del catálogo.
- [ ] **E.3 Prueba de concurrencia** · `CreateProfileConcurrencyTest`
  - **DoD:** contra Testcontainers; 2 (y luego 10) peticiones paralelas de la misma cuenta con `max_profiles = 1` usando `ExecutorService` + `CountDownLatch`; el `ExecutorService` se cierra en `finally`/try-with-resources.
  - **Criterio de aceptación:** *Given* N peticiones simultáneas *Then* exactamente 1 `201`, N-1 `403` y `COUNT(*) = 1` en `profile_core.profiles`.

## 📍 Hito F: `ClaimUsernameUseCase` + `POST /api/v1/profiles/{id}/claim-username` (Día 11)
**DoD del hito:** un perfil propio `PENDING` pasa a `ACTIVE` con un username único; perfiles ajenos son inaccesibles.
**Criterio de aceptación del hito:** cumple AC-P3.1 a AC-P3.5 de la spec.

- [ ] **F.1 Caso de uso** · `ClaimUsernameCommand`, `ClaimUsernameUseCase`, `ClaimUsernameUseCaseTest`
  - **DoD:** `@Transactional`; `Username.of` → `findByIdAndAccountId` (vacío → `ProfileAccessDeniedException`) → `existsByUsername` (sí → `UsernameAlreadyTakenException`) → `profile.claimUsername` → `save` (la carrera la cubre el `UNIQUE` vía C.3).
  - **Criterio de aceptación:** *Given* un perfil de otra cuenta *Then* `ProfileAccessDeniedException` y nada cambia en BD; *Given* username tomado *Then* `UsernameAlreadyTakenException`.
- [ ] **F.2 Endpoint REST** · `ProfileController`, `ClaimUsernameRequest`, `GlobalExceptionHandler` (mapeos)
  - **DoD:** `POST /api/v1/profiles/{id}/claim-username` con `{username}` `@NotBlank`; `{id}` no UUID → `403 ERR_PROFILE_ACCESS_DENIED_403` (misma respuesta que inexistente); mapeos `409 ERR_USERNAME_TAKEN_409`, `409 ERR_INVALID_STATE_409`, `422 ERR_USERNAME_INVALID_422`.
  - **Criterio de aceptación:** *Given* un perfil `PENDING` propio *When* reclama `Seba_Dev` *Then* `200` con `username = seba_dev` y `status = ACTIVE`.
- [ ] **F.3 Pruebas anti-IDOR y de carrera** · `ProfileControllerTest`
  - **DoD:** casos: perfil ajeno, id inexistente, id mal formado (las tres respuestas idénticas), reclamo repetido, dos cuentas reclamando el mismo username en paralelo.
  - **Criterio de aceptación:** *Given* la cuenta B *When* reclama sobre el perfil de A *Then* `403` y el perfil de A sigue `PENDING`; *Given* dos reclamos paralelos del mismo username *Then* uno `200` y otro `409`.

## 📍 Hito G: Cierre, integración y writeback (Día 12)
**DoD del hito:** PR a `dev` con CI verde, Quality Gates de la sección 6 de `AGENTS.md` marcados y vault actualizado.
**Criterio de aceptación del hito:** la Tarea 2.3 del [[Sprint-01-identidad-planes-diseno-componentes]] queda `[x]` con enlace al PR.

- [ ] **G.1 Smoke E2E vía Gateway**
  - **DoD:** con `docker compose -f infra/docker/docker-compose.yml up -d`, Gateway y `ms-profile` levantados; si `ms-identity` aún no publica, se publica el evento a mano en la UI de RabbitMQ con el payload del catálogo; resultado anotado en el sprint.
  - **Criterio de aceptación:** *Given* un JWT válido *When* `POST /api/v1/profiles` y luego `claim-username` a través de `:3000` *Then* `201` y `200`; sin JWT *Then* `401` del Gateway.
- [ ] **G.2 Quality Gates y SonarQube**
  - **DoD:** checklist de la sección 6 de `AGENTS.md` (puntos 1-5, 9, 10, 12, 14) revisado en el PR; SonarQube Rating A, 0 code smells nuevos; `node infra/scripts/check-infra-guardrails.mjs` en verde.
  - **Criterio de aceptación:** *Given* el PR *When* corre CI *Then* todos los checks en verde y sin warnings nuevos.
- [ ] **G.3 Writeback al Second Brain**
  - **DoD:** marcar estas tareas; actualizar [[Sprint-01-identidad-planes-diseno-componentes]] (Tarea 2.3 + registro diario), [[Catalogo-Contratos-Endpoints-REST]] (códigos `409 ERR_ENTITLEMENTS_NOT_READY_409`, `409 ERR_INVALID_STATE_409`, `422 ERR_USERNAME_INVALID_422`), [[Fase-1-Registro-y-Alta-Identity]] y `status` de spec/plan a `accepted`.
  - **Criterio de aceptación:** *Given* el vault *When* se abre el grafo *Then* las notas nuevas no son huérfanas y enlazan a [[MOC-SymbioLink]].

## 🔗 Navegación
- [[Spec-ms-profile-Fase-1-Alta-Inicial]] · [[Plan-ms-profile-Fase-1-Alta-Inicial]] · [[Flujo-Alta-Perfil-ms-profile-Fase-1.canvas]] · [[Sprint-01-identidad-planes-diseno-componentes]] · [[Product-Backlog]] · [[MOC-SymbioLink]]
