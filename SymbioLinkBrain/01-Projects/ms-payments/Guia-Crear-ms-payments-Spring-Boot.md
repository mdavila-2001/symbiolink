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
>
> El ADR-016 (PR #40, `status: proposed`) todavía dice "dentro de `ms-plan`": hay que alinearlo con estas dos decisiones antes de aceptarlo. Esta guía no es un ADR ni un contrato: los endpoints y eventos de abajo son **propuestas** hasta que se registren en los catálogos.

## 1. Frontera con `ms-plan`
| | `ms-payments` | `ms-plan` |
| :--- | :--- | :--- |
| Es dueño de | Pagos, sesiones de checkout, eventos de la pasarela | Planes, cuotas y estado de la suscripción |
| Base de datos | `symbiolink_payments_db` (DDL `07`) | `symbiolink_plan_db` |
| Emite | `payment.succeeded`, `payment.failed`... (outbox) | `plan.entitlements.changed` (ADR-008) |

Flujo: el cliente pide pagar → `ms-payments` crea el pago `PENDING` y una sesión en la pasarela y devuelve su URL → el usuario paga en la pasarela → la pasarela llama al **webhook** → `ms-payments` marca `SUCCEEDED` y escribe `payment.succeeded` en el outbox → un relay lo publica → un **consumer nuevo en `ms-plan`** (con el patrón de inbox idempotente de `UserRegisteredInboxConsumer`) hace el cambio de plan con la lógica de ADR-008. Hoy `POST /api/v1/plans/upgrade` cambia el plan sin cobrar; tendrá que dejar de ser accesible directamente.

## 2. Pasos (ver reglas 02, 08 y 09)
1. **Rama** desde `dev`: `git checkout dev && git pull origin dev && git checkout -b feat/ms-payments-scaffold`.
2. **Esqueleto** con Spring Initializr dentro de `apps/`, con las mismas coordenadas que `ms-identity` (grupo `org.mdavila-2001`, Boot `4.1.1`, Java `27`, Maven):
   ```bash
   curl https://start.spring.io/starter.zip -d type=maven-project -d language=java \
     -d bootVersion=4.1.1 -d javaVersion=27 -d groupId=org.mdavila-2001 \
     -d artifactId=symbiolink-ms-payments -d name=symbiolink-ms-payments \
     -d packageName=org.mdavila2001.symbiolinkmspayments \
     -d dependencies=web,validation,security,data-jpa,postgresql,amqp,actuator,testcontainers \
     -o ms-payments.zip
   mkdir apps/symbiolink-ms-payments && unzip ms-payments.zip -d apps/symbiolink-ms-payments && rm ms-payments.zip
   ```
   Del `pom.xml` de `ms-identity` copia lo que falta: `archunit-junit5` (`1.5.1`), `awaitility` y los Testcontainers de PostgreSQL y RabbitMQ. No lleva `jjwt` ni `bouncycastle`: **este servicio no valida JWT** (ver paso 5). El SDK de la pasarela va detrás de un puerto (paso 4) con la versión fijada.
3. **Capas hexagonales** (igual que `ms-identity`): `domain/{model,event,exception,port,state}`, `application/{usecase,dto,port}`, `infrastructure/{config,persistence,adapter,messaging,security}` y `presentation/{controller,dto,handler}`. Copia el `ArchitectureTest` de `ms-identity`: prohíbe Spring y JPA en `domain/`.
4. **Dominio** (sin Spring ni JPA):
   - `Payment` como agregado con el **State Pattern** (el de `Account` en identity): `PENDING → SUCCEEDED | FAILED | CANCELED | EXPIRED` y `SUCCEEDED → REFUNDED`. Cualquier otra transición es una excepción de dominio.
   - `Money` como `record` (`long amountMinor`, `String currency`): **nunca `double` ni `float`**; 999 = USD 9.99.
   - Puertos: `PaymentRepository`, `WebhookEventRepository`, `OutboxRepository`, `EventPublisher` y `PaymentGateway` (crear sesión, verificar firma del webhook). El adaptador real de la pasarela y uno **simulado** implementan `PaymentGateway`.
   - Casos de uso: `CreateCheckoutSessionUseCase` (con la clave de idempotencia), `HandleGatewayWebhookUseCase` (verifica firma, registra el evento con `ON CONFLICT DO NOTHING`, cambia el estado y escribe el outbox **en una sola transacción**) y `ExpirePendingPaymentsUseCase`.
5. **Identidad y seguridad:** igual que `ms-profile` (ADR-013), un `GatewayIdentityFilter` lee `X-Account-Id` (el gateway lo inyecta tras validar el JWT y descarta el del cliente). El **webhook es la excepción**: no lleva JWT y se autentica con la **firma de la pasarela**, verificada con un secreto de entorno. Toda lectura y mutación lleva la tupla `(id, accountId)` (anti-IDOR). Errores RFC 9457 con el `GlobalExceptionHandler` de identity.
6. **Persistencia:** entidades JPA solo en `infrastructure/persistence`, con `@Version` (la columna `version` ya existe) y `PESSIMISTIC_WRITE` donde un webhook y una expiración puedan chocar. Usa el rol `payments_app_user` (DML sin `DELETE` en pagos). Nada de Flyway ni `ddl-auto`: el DDL es el archivo `07_symbiolink_payments_db.sql`.
7. **Mensajería:** outbox y relay como en `ms-identity` (`PublishOutboxMessagesUseCase`, `OutboxRelayScheduler`, `RabbitEventPublisherAdapter`, con confirmaciones). Registra las colas y routing keys nuevas en `infra/rabbitmq/definitions.json` y en [[Catalogo-Eventos-AMQP-RabbitMQ]].
8. **Imagen y Compose:** copia el `Dockerfile` de `ms-identity` (JDK 27 para compilar, JRE 27 y usuario `app` para ejecutar) con un puerto propio (propuesta: `8083`); servicio `ms-payments` en el perfil `apps` con `expose` (sin publicar puertos), healthcheck de Actuator y credenciales por `.env` (ADR-004).
9. **Gateway:** añade `payments` a `service-routes.ts` y `MS_PAYMENTS_URL` al Compose. El webhook necesita una **ruta pública** en `public-routes.ts` (sin JWT); su cuerpo debe llegar **intacto** al servicio para poder verificar la firma. Fija un tamaño máximo de cuerpo.
10. **Pruebas:** Testcontainers con PostgreSQL 16 y el **DDL oficial** (como `ms-profile`), ArchUnit, y la pasarela simulada para el E2E sin cuenta real. Añade un paso al runner de E2E (`infra/scripts/`).
11. **Registro en el vault y repo:** ADR del servicio (o aceptar el 016 ya corregido), fila en el `CLAUDE.md`/`AGENTS.md` (puerto, stack, base), MOC, [[Catalogo-Contratos-Endpoints-REST]] y el canvas de topología.

## 3. Antes de aplicar el DDL
`infra/database/migrations/07_symbiolink_payments_db.sql` ya está en el repo y declarado en `infra/scripts/database-env.mjs`. Para usarlo en Neon:
1. Crear la base `symbiolink_payments_db` en el proyecto de Neon.
2. Añadir `PAYMENTS_DATABASE_URL` al `.env` (plantilla en `.env.example`).
3. `yarn --cwd infra/scripts db:apply` y luego `db:verify`.

> [!WARNING]
> Desde este cambio, `db:apply`, `db:verify` y los scripts de rotación **fallan con un mensaje claro si falta `PAYMENTS_DATABASE_URL`**. Cada persona que los use debe definirla.

## 4. Preguntas abiertas para el Product Owner
- ¿Qué pasarela y qué monedas o países se cobran? (el puerto `PaymentGateway` lo deja abierto).
- ¿Cobro mensual solamente o también anual? (`BillingPeriod` ya existe en `ms-plan`).
- ¿Periodo de gracia ante un pago fallido antes de bajar de plan (`PAST_DUE`)?
- ¿`ENTERPRISE` se contrata por checkout o con contacto comercial?
- ¿Reembolsos? El DDL ya admite `REFUNDED`, pero el flujo no está definido.

---
[[MOC-SymbioLink]] · [[Especificacion-DDL-Bases-de-Datos]] · [[Catalogo-Contratos-Endpoints-REST]]
