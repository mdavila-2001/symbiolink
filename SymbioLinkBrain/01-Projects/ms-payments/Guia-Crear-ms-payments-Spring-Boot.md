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
1. **`pom.xml`:** compáralo con el de `ms-identity`. Deben coincidir `groupId` (`org.mdavila-2001`), `<name>`, `<description>` (`symbiolink-ms-payments`) y `<java.version>` (`27`). Spring Boot 4 modularizó los starters, así que el asistente puede generar **nombres distintos** a los de `ms-identity`: deja los mismos que usa `ms-identity`. El detalle de qué dependencias, plugins y propiedades llevar está en el apartado **Dependencias del `pom.xml`** de más abajo.
2. **Archivos auxiliares:** copia de `ms-identity` `.gitignore`, `.gitattributes`, `.dockerignore` y `Dockerfile` (cambia el nombre del jar y el puerto). Conserva el `.mvn/` y `mvnw` que generó IntelliJ (`maven-wrapper.jar` ya está ignorado). Borra `HELP.md`.
3. **`application.properties`:** mismo patrón que `ms-identity`: todo como `${VARIABLE:valor-por-defecto}`, **sin contraseña por defecto**, `spring.jpa.hibernate.ddl-auto=none`, `spring.jpa.open-in-view=false`, `spring.jpa.properties.hibernate.default_schema=payments_core` y `server.port=${SERVER_PORT:8083}` (puerto propuesto). Acompáñalo de un `application.properties.example`.
4. **`.env.example`** en `apps/symbiolink-ms-payments/`: **`check-infra-guardrails.mjs` falla si falta**. Incluye `SERVER_PORT`, `SPRING_DATASOURCE_URL/USERNAME/PASSWORD` (rol `payments_app_user`), la URL de RabbitMQ y los secretos de la pasarela solo como *placeholders* (nunca valores reales, ADR-004).
5. **Rutas:** todos los endpoints bajo `/api/v1/...` (hay un guardrail de endpoints versionados).
6. Corre `node infra/scripts/check-infra-guardrails.mjs` y exige 10/10 antes de commitear.

### Dependencias del `pom.xml`
Referencia: `ms-identity` (el servicio Java más limpio). Lo que el asistente deja y lo que falta:

| Dependencia | Alcance | Nota |
| :--- | :--- | :--- |
| `spring-boot-starter-web`, `-validation`, `-security`, `-data-jpa`, `-amqp`, `-actuator` | compile | Las del asistente. Security es para el filtro de identidad por cabecera, no para JWT. |
| `org.postgresql:postgresql` | runtime | Driver. |
| `spring-boot-devtools` | runtime, `optional` | Opcional, como en `ms-identity` y `ms-profile`. |
| `spring-boot-starter-test`, `spring-security-test`, `spring-boot-starter-data-jpa-test` | test | Las pruebas. |
| `spring-boot-testcontainers`, `org.testcontainers:testcontainers-junit-jupiter`, `testcontainers-postgresql`, `testcontainers-rabbitmq` | test | El asistente solo añade `spring-boot-testcontainers`: **faltan los tres de `org.testcontainers`**. |
| `org.awaitility:awaitility` | test | Esperas en las pruebas del relay y del consumer. |
| `com.tngtech.archunit:archunit-junit5` | test | Versión `1.5.1` en la propiedad `<archunit.version>`. **No la añade el asistente.** |

**Plugins y propiedades (cópialos del `<build>` de `ms-identity`):**
- `maven-compiler-plugin` con `-Xlint:all,-processing,-serial` y **`-Werror`**: cualquier *warning* rompe el build (regla 06, cero avisos). Si IntelliJ marca algo al compilar, corrígelo en vez de silenciarlo.
- `spring-boot-maven-plugin` y `jacoco-maven-plugin` (propiedad `<jacoco.version>0.8.16</jacoco.version>`, `prepare-agent` y `report` en `verify`).

**No añadas** lo que otros servicios traen y este no usa:
- `spring-boot-starter-data-redis`: es de `ms-identity` para la lista negra de tokens; payments no valida tokens.
- `jjwt` y `bouncycastle`: tampoco hay JWT aquí.
- `flyway`: el DDL es el archivo `07` y se aplica con `db:apply`. `ms-profile` lo declara pero lo deja desactivado (`spring.flyway.enabled=false`).
- `lombok` y `mapstruct`: `ms-profile` los declara pero **ningún archivo los importa**; `ms-identity` los quitó por inútiles (commit `3dcf056`). El dominio usa `record` y mapeo manual.

**Más adelante, no ahora:**
- **SDK de la pasarela** (por ejemplo `com.stripe:stripe-java`) con versión fija, detrás del puerto `PaymentGateway`. Se añade cuando el Product Owner elija pasarela. Sin SDK, la firma del webhook se verifica con `javax.crypto.Mac` (HMAC-SHA256) del JDK, comparando en tiempo constante (`MessageDigest.isEqual`).
- **WireMock** solo si algún día se prueba el adaptador HTTP real de la pasarela; ningún servicio Java lo usa hoy y la pasarela simulada basta.

### C. Configurar IntelliJ
- **Abre el monorepo completo** (`symbiolink/`), no solo la carpeta del servicio, y añade el módulo desde la ventana **Maven** (➕ ▸ `apps/symbiolink-ms-payments/pom.xml`). Así tienes `ms-identity` y `ms-profile` a mano como referencia.
- **SDK:** *Project Structure* (`Ctrl+Alt+Mayús+S`) ▸ Project SDK = Temurin 27 y Language level 27. Tras editar el `pom.xml`, **Reload All Maven Projects**.
- **Formato:** activa *Settings ▸ Editor ▸ Code Style ▸ Enable EditorConfig support*. El repo exige UTF-8, **fin de línea LF** y 4 espacios en Java (`.editorconfig`); comprueba que la barra de estado muestre `LF`. En Windows, un `mvnw` con CRLF **rompe la imagen de Docker** (Alpine no lo ejecuta): el `.gitattributes` copiado lo fija en LF, no lo quites.
- **Ejecutar:** IntelliJ crea una configuración *Spring Boot* al abrir la clase `main`. Define las variables en su campo **Environment variables**: IntelliJ no lee el `.env` por sí solo (el plugin *EnvFile* lo permite). No commitees `.env`; `.idea/` y `*.iml` ya los ignora el repo.
- **Pruebas:** Testcontainers necesita **Docker en marcha**. Desde la terminal del IDE: `./mvnw clean test` (`mvnw.cmd clean test` en Windows).
- **Base local (opcional):** la pestaña *Database* (Ultimate) sirve para mirar `payments_core` en un Postgres local con el DDL `07` aplicado; usa credenciales de propietario solo en local.
- **Commits y ramas:** `feat/ms-payments-scaffold` y mensajes `feat(payments): ...` (ver `CLAUDE.md` §4).

## 4. Neon: crear la base y aplicar el DDL

**¿Hay que configurar Storage u otra cosa en Neon? No.** Neon Storage (el S3) es solo para objetos y lo usa únicamente `ms-media` ([[ADR-001-Perimetro-Docker-Zero-Trust-y-Storage-S3]]); `ms-payments` no guarda archivos y su DDL no lo menciona. Tampoco hay que activar Neon Auth ni la Data API, ni crear roles a mano: el DDL crea el rol `payments_app_user` (`NOLOGIN`), el esquema `extensions` con `pgcrypto` y los esquemas `payments_core` y `payments_infra`. Lo único que hay que crear en Neon es **una base de datos vacía**.

Los nombres de los menús de la consola de Neon pueden cambiar; la secuencia es esta:
1. **Crear la base** `symbiolink_payments_db` en el mismo proyecto y rama donde están las otras cinco, con el **mismo propietario** (`neondb_owner`). Consola: *Branches ▸ (rama) ▸ Databases ▸ New database*. Con la CLI: `neon databases create --name symbiolink_payments_db --role-name neondb_owner`.
2. **Copiar la cadena de conexión** del propietario para esa base (*Connect*, eligiendo rama, base y rol). Neon da dos hosts: el **directo** y el del **pooler** (lleva `-pooler`). Para `db:apply` usa el **directo**; el `.env.example` ya lo recomienda si el pooler da problemas, y con `ms-plan` el pooler rechazó `search_path` como opción de arranque ([[ADR-008-ms-plan-Cambio-de-Plan-con-Outbox-Transaccional-y-Relay]]).
3. **Pegarla en el `.env` de la raíz** (ignorado por git), con el mismo formato de las demás:
   `PAYMENTS_DATABASE_URL=postgresql://<propietario>:<password>@<host-directo>/symbiolink_payments_db?sslmode=verify-full&channel_binding=require`
4. **Aplicar el DDL:** `yarn --cwd infra/scripts db:apply`.
   > [!WARNING]
   > `db:apply` **no tiene filtro por servicio**: recorre las seis bases y MongoDB. Exige las seis `*_DATABASE_URL`, `MONGODB_URI`, `SYMBIOLINK_APP_USER_PASSWORD` y `mongosh` instalado. Es idempotente, pero **también reaplica el DDL de `ms-media`**, que cambió el 2026-11-09 (`profile_id` y nuevo `UNIQUE`): en Neon esa tabla debería estar vacía porque el servicio nunca guardó datos allí; si tuviera filas sin perfil, la migración aborta con un error claro en vez de inventar un perfil.
5. **Verificar:** `yarn --cwd infra/scripts db:verify`. Debe quedar todo en verde; el servicio nuevo añade su suite de 8 comprobaciones (esquemas, tablas, UUID por defecto, `42501` en `public`, `search_path`).
6. **Credenciales del servicio** (en `apps/symbiolink-ms-payments/.env`):
   - `SPRING_DATASOURCE_URL=jdbc:postgresql://<host>/symbiolink_payments_db?sslmode=verify-full`
   - `SPRING_DATASOURCE_USERNAME=payments_app_user`
   - `SPRING_DATASOURCE_PASSWORD=` el valor de `SYMBIOLINK_APP_USER_PASSWORD`, que `db:apply` asigna al rol. Neon exige **≥ 60 bits de entropía** (12 o más caracteres con mayúsculas, minúsculas, dígitos y símbolos). En producción, un secreto distinto por servicio (ADR-003).
   - El servicio **nunca** usa la URL del propietario: solo el rol DML, que no puede crear tablas ni borrar pagos.

**Alternativa sin `mongosh`:** si solo quieres crear la base de pagos, aplica el archivo con `psql` y fija la contraseña de forma interactiva, para que no quede en el historial del shell:
```bash
psql "$PAYMENTS_DATABASE_URL" -v ON_ERROR_STOP=1 -f infra/database/migrations/07_symbiolink_payments_db.sql
psql "$PAYMENTS_DATABASE_URL" -c "ALTER ROLE payments_app_user WITH LOGIN"
psql "$PAYMENTS_DATABASE_URL"   # y dentro: \password payments_app_user
```

**Si algo sale mal:** la base es nueva y no tiene datos, así que basta con borrarla en la consola y repetir. El procedimiento de reset de [[Procedimiento-Reset-y-Reaplicacion-DDL]] es para bases que ya existían con otro esquema.

> [!NOTE]
> Los scripts `db:rotate-app-password` y `db:rotate-neon-owners` también recorren todos los servicios, así que desde ahora incluyen `payments` y piden `PAYMENTS_DATABASE_URL`.

## 5. Preguntas abiertas para el Product Owner
- ¿Qué pasarela y qué monedas o países se cobran? (el puerto `PaymentGateway` lo deja abierto).
- ¿Cobro mensual solamente o también anual? (`BillingPeriod` ya existe en `ms-plan`).
- ¿Periodo de gracia ante un pago fallido antes de bajar de plan (`PAST_DUE`)?
- ¿`ENTERPRISE` se contrata por checkout o con contacto comercial?
- ¿Reembolsos? El DDL ya admite `REFUNDED`, pero el flujo no está definido.

---
[[MOC-SymbioLink]] · [[Especificacion-DDL-Bases-de-Datos]] · [[Catalogo-Contratos-Endpoints-REST]]
