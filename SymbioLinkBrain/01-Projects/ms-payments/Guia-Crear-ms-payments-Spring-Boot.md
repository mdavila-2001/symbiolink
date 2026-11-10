---
title: "Guía: crear ms-payments (Spring Boot 4 / Java 27)"
type: guide
status: active
tags:
  - service/ms-payments
  - architecture/payments
  - guide/scaffolding
aliases:
  - "Guía ms-payments"
  - "Crear ms-payments"
date: 2026-11-10
updated: 2026-11-10
related:
  - "[[MOC-SymbioLink]]"
  - "[[ADR-016-ms-payments-Servicio-Aparte-Checkout-Alojado-y-Webhook]]"
  - "[[Especificacion-DDL-Bases-de-Datos]]"
  - "[[ADR-008-ms-plan-Cambio-de-Plan-con-Outbox-Transaccional-y-Relay]]"
  - "[[ADR-013-ms-profile-Identidad-por-Cabecera-y-Cuota-No-Lista]]"
  - "[[ADR-011-ms-identity-Argon2id-JWT-RS256-Blacklist-y-Outbox]]"
  - "[[Catalogo-Eventos-AMQP-RabbitMQ]]"
  - "[[Catalogo-Contratos-Endpoints-REST]]"
  - "[[02-java-spring-ddd-hexagonal]]"
  - "[[08-framework-cli-scaffolding]]"
---

# Guía: crear `ms-payments` (Spring Boot 4 / Java 27)

> [!NOTE] Decisiones de Marcelo (2026-11-10)
> 1. El cobro de suscripciones es un **servicio aparte** (`ms-payments`), no parte de `ms-plan`.
> 2. Se construye con **Spring Boot** (Java 27), igual que `ms-identity` y `ms-profile`.
> 3. El proyecto se crea **desde IntelliJ IDEA**.
>
> Las decisiones 1 y 2 ya están recogidas en [[ADR-016-ms-payments-Servicio-Aparte-Checkout-Alojado-y-Webhook]] (sigue `proposed` hasta que lo acepte el Product Owner). Esta guía no es un ADR ni un contrato: los endpoints y eventos de abajo son **propuestas** hasta que se registren en los catálogos.

## 1. Frontera con `ms-plan`
| | `ms-payments` | `ms-plan` |
| :--- | :--- | :--- |
| Es dueño de | Pagos, sesiones de checkout, eventos de la pasarela | Planes, cuotas y estado de la suscripción |
| Base de datos | `symbiolink_payments_db` (DDL `07`) | `symbiolink_plan_db` |
| Emite | `payment.succeeded`, `payment.failed`... (outbox) | `plan.entitlements.changed` (ADR-008) |

Flujo: el cliente pide pagar → `ms-payments` crea el pago `PENDING` y una sesión en la pasarela y devuelve su URL → el usuario paga en la pasarela → la pasarela llama al **webhook** → `ms-payments` marca `SUCCEEDED` y escribe `payment.succeeded` en el outbox → un relay lo publica → un **consumer nuevo en `ms-plan`** (con el patrón de inbox idempotente de `UserRegisteredInboxConsumer`) hace el cambio de plan con la lógica de ADR-008. Hoy `POST /api/v1/plans/upgrade` cambia el plan sin cobrar; tendrá que dejar de ser accesible directamente.

## 2. Pasos (ver reglas 02, 08 y 09)
1. **Rama** desde `dev`: `git checkout dev && git pull origin dev && git checkout -b feat/ms-payments-scaffold`.
2. **Crear el proyecto en IntelliJ** (ver la sección 3 para el detalle y los ajustes del IDE).
3. **Alinear el proyecto generado con `ms-identity`** (sección 3, paso B) y crear sus **capas hexagonales** (igual que `ms-identity`): `domain/{model,event,exception,port,state}`, `application/{usecase,dto,port}`, `infrastructure/{config,persistence,adapter,messaging,security}` y `presentation/{controller,dto,handler}`. Copia el `ArchitectureTest` de `ms-identity`: prohíbe Spring y JPA en `domain/`.
4. **Dominio** (sin Spring ni JPA):
   - `Payment` como agregado con el **State Pattern** (el de `Account` en identity): `PENDING → SUCCEEDED | FAILED | CANCELED | EXPIRED` y `SUCCEEDED → REFUNDED`. Cualquier otra transición es una excepción de dominio.
   - `Money` como `record` (`long amountMinor`, `String currency`): **nunca `double` ni `float`**; 999 = USD 9.99.
   - Puertos: `PaymentRepository`, `WebhookEventRepository`, `OutboxRepository`, `EventPublisher` y `PaymentGateway` (crear sesión, verificar firma del webhook). El adaptador real de la pasarela y uno **simulado** implementan `PaymentGateway`.
   - Casos de uso: `CreateCheckoutSessionUseCase` (con la clave de idempotencia), `HandleGatewayWebhookUseCase` (verifica firma, registra el evento con `ON CONFLICT DO NOTHING`, cambia el estado y escribe el outbox **en una sola transacción**) y `ExpirePendingPaymentsUseCase`.
5. **Identidad y seguridad:** igual que `ms-profile` (ADR-013), un `GatewayIdentityFilter` lee `X-Account-Id` (el gateway lo inyecta tras validar el JWT y descarta el del cliente). El **webhook es la excepción**: no lleva JWT y se autentica con la **firma de la pasarela**, verificada con un secreto de entorno. Toda lectura y mutación lleva la tupla `(id, accountId)` (anti-IDOR). Errores RFC 9457 con el `GlobalExceptionHandler` de identity.
6. **Persistencia:** entidades JPA solo en `infrastructure/persistence`, con `@Version` (la columna `version` ya existe) y `PESSIMISTIC_WRITE` donde un webhook y una expiración puedan chocar. Usa el rol `payments_app_user` (DML sin `DELETE` en pagos). Nada de Flyway ni `ddl-auto`: el DDL es el archivo `07_symbiolink_payments_db.sql`.
7. **Mensajería:** outbox y relay como en `ms-identity` (`PublishOutboxMessagesUseCase`, `OutboxRelayScheduler`, `RabbitEventPublisherAdapter`, con confirmaciones). Registra las colas y routing keys nuevas en `infra/rabbitmq/definitions.json` y en [[Catalogo-Eventos-AMQP-RabbitMQ]].
8. **Imagen y Compose:** el `Dockerfile` copiado de `ms-identity` en la sección 3 (JDK 27 para compilar, JRE 27 y usuario `app` para ejecutar) con un puerto propio (propuesta: `8083`); servicio `ms-payments` en el perfil `apps` con `expose` (sin publicar puertos), healthcheck de Actuator y credenciales por `.env` (ADR-004).
9. **Gateway:** añade `payments` a `service-routes.ts` y `MS_PAYMENTS_URL` al Compose. El webhook necesita una **ruta pública** en `public-routes.ts` (sin JWT); su cuerpo debe llegar **intacto** al servicio para poder verificar la firma (desde el PR #41 el gateway reenvía el `content-length` del cliente, así que el cuerpo ya no sale en `chunked`). Fija un tamaño máximo de cuerpo.
10. **Pruebas:** Testcontainers con PostgreSQL 16 y el **DDL oficial** (como `ms-profile`), ArchUnit, y la pasarela simulada para el E2E sin cuenta real. Añade un paso al runner de E2E (`infra/scripts/`).
11. **Registro en el vault y repo:** aceptar el [[ADR-016-ms-payments-Servicio-Aparte-Checkout-Alojado-y-Webhook]] cuando el Product Owner lo apruebe (ya recoge servicio aparte y Spring Boot), fila en el `CLAUDE.md`/`AGENTS.md` (puerto, stack, base), MOC, [[Catalogo-Contratos-Endpoints-REST]] y el canvas de topología.

## 3. Crear el proyecto desde IntelliJ

### A. Generar el esqueleto
**File ▸ New ▸ Project ▸ Spring Boot** (el generador de Spring Initializr viene en IntelliJ IDEA **Ultimate**; en **Community**, entra a https://start.spring.io con los mismos valores, descarga el zip y descomprímelo dentro de `apps/`).

| Campo del asistente | Valor |
| :--- | :--- |
| Server URL | `start.spring.io` (el predeterminado) |
| Name | `symbiolink-ms-payments` |
| Location | `<ruta del repo>/apps` (IntelliJ crea `apps/symbiolink-ms-payments`) |
| Create Git repository | **sin marcar**: el monorepo ya es el repositorio y uno anidado rompería los commits |
| Language / Type | Java / Maven |
| Group | `org.mdavila-2001` |
| Artifact | `symbiolink-ms-payments` |
| Package name | `org.mdavila2001.symbiolinkmspayments` |
| JDK / Java | Eclipse Temurin **27** (la misma que usan los Dockerfiles; **Download JDK…** si no la tienes) / `27` |
| Packaging | Jar |
| Spring Boot | **4.1.1**, la de `ms-identity`. Si el asistente no la ofrece, elige la 4.1.x más cercana y corrige el `<parent>` del `pom.xml` a mano |
| Dependencies | Spring Web, Validation, Spring Security, Spring Data JPA, PostgreSQL Driver, Spring for RabbitMQ, Spring Boot Actuator, Testcontainers |

No marques Lombok (el proyecto usa `record` para los value objects) ni JWT: **este servicio no valida tokens**. DevTools es opcional (`ms-identity` lo trae).

### B. Alinear lo generado con `ms-identity` (obligatorio)
El asistente deja un proyecto que arranca, pero no cumple las convenciones del repo. Antes del primer commit:
1. **`pom.xml`:** compáralo con el de `ms-identity`. Deben coincidir `groupId` (`org.mdavila-2001`), `<name>`, `<description>` (`symbiolink-ms-payments`) y `<java.version>` (`27`). Spring Boot 4 modularizó los starters, así que el asistente puede generar **nombres distintos** a los de `ms-identity`: deja los mismos que usa `ms-identity` (`spring-boot-starter-web`, `spring-boot-starter-data-jpa-test`, `spring-boot-testcontainers`...). Añade `archunit-junit5` (`1.5.1`), `awaitility` y los Testcontainers de PostgreSQL, RabbitMQ y JUnit.
2. **Archivos auxiliares:** copia de `ms-identity` `.gitignore`, `.gitattributes`, `.dockerignore` y `Dockerfile` (cambia el nombre del jar y el puerto). Conserva el `.mvn/` y `mvnw` que generó IntelliJ (`maven-wrapper.jar` ya está ignorado). Borra `HELP.md`.
3. **`application.properties`:** mismo patrón que `ms-identity`: todo como `${VARIABLE:valor-por-defecto}`, **sin contraseña por defecto**, `spring.jpa.hibernate.ddl-auto=none`, `spring.jpa.open-in-view=false`, `spring.jpa.properties.hibernate.default_schema=payments_core` y `server.port=${SERVER_PORT:8083}` (puerto propuesto). Acompáñalo de un `application.properties.example`.
4. **`.env.example`** en `apps/symbiolink-ms-payments/`: **`check-infra-guardrails.mjs` falla si falta**. Incluye `SERVER_PORT`, `SPRING_DATASOURCE_URL/USERNAME/PASSWORD` (rol `payments_app_user`), la URL de RabbitMQ y los secretos de la pasarela solo como *placeholders* (nunca valores reales, ADR-004).
5. **Rutas:** todos los endpoints bajo `/api/v1/...` (hay un guardrail de endpoints versionados).
6. Corre `node infra/scripts/check-infra-guardrails.mjs` y exige 10/10 antes de commitear.

### C. Configurar IntelliJ
- **Abre el monorepo completo** (`symbiolink/`), no solo la carpeta del servicio, y añade el módulo desde la ventana **Maven** (➕ ▸ `apps/symbiolink-ms-payments/pom.xml`). Así tienes `ms-identity` y `ms-profile` a mano como referencia.
- **SDK:** *Project Structure* (`Ctrl+Alt+Mayús+S`) ▸ Project SDK = Temurin 27 y Language level 27. Tras editar el `pom.xml`, **Reload All Maven Projects**.
- **Formato:** activa *Settings ▸ Editor ▸ Code Style ▸ Enable EditorConfig support*. El repo exige UTF-8, **fin de línea LF** y 4 espacios en Java (`.editorconfig`); comprueba que la barra de estado muestre `LF`. En Windows, un `mvnw` con CRLF **rompe la imagen de Docker** (Alpine no lo ejecuta): el `.gitattributes` copiado lo fija en LF, no lo quites.
- **Ejecutar:** IntelliJ crea una configuración *Spring Boot* al abrir la clase `main`. Define las variables en su campo **Environment variables**: IntelliJ no lee el `.env` por sí solo (el plugin *EnvFile* lo permite). No commitees `.env`; `.idea/` y `*.iml` ya los ignora el repo.
- **Pruebas:** Testcontainers necesita **Docker en marcha**. Desde la terminal del IDE: `./mvnw clean test` (`mvnw.cmd clean test` en Windows).
- **Base local (opcional):** la pestaña *Database* (Ultimate) sirve para mirar `payments_core` en un Postgres local con el DDL `07` aplicado; usa credenciales de propietario solo en local.
- **Commits y ramas:** `feat/ms-payments-scaffold` y mensajes `feat(payments): ...` (ver `CLAUDE.md` §4).

## 4. Antes de aplicar el DDL
`infra/database/migrations/07_symbiolink_payments_db.sql` ya está en el repo y declarado en `infra/scripts/database-env.mjs`. Para usarlo en Neon:
1. Crear la base `symbiolink_payments_db` en el proyecto de Neon.
2. Añadir `PAYMENTS_DATABASE_URL` al `.env` (plantilla en `.env.example`).
3. `yarn --cwd infra/scripts db:apply` y luego `db:verify`.

> [!WARNING]
> Desde este cambio, `db:apply`, `db:verify` y los scripts de rotación **fallan con un mensaje claro si falta `PAYMENTS_DATABASE_URL`**. Cada persona que los use debe definirla.

## 5. Preguntas abiertas para el Product Owner
- ¿Qué pasarela y qué monedas o países se cobran? (el puerto `PaymentGateway` lo deja abierto).
- ¿Cobro mensual solamente o también anual? (`BillingPeriod` ya existe en `ms-plan`).
- ¿Periodo de gracia ante un pago fallido antes de bajar de plan (`PAST_DUE`)?
- ¿`ENTERPRISE` se contrata por checkout o con contacto comercial?
- ¿Reembolsos? El DDL ya admite `REFUNDED`, pero el flujo no está definido.

---
[[MOC-SymbioLink]] · [[Especificacion-DDL-Bases-de-Datos]] · [[Catalogo-Contratos-Endpoints-REST]]
