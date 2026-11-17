---
title: "Sprint 04: Ciclo de Vida de la Suscripción y Administración"
type: sprint
status: done
sprint: 4
goal: "El ciclo de vida de la suscripción queda completo (cancelar a fin de ciclo, vencer, bajar de plan con cascada y reembolsar) y un administrador puede suspender cuentas y retirar templates sin dejar perfiles rotos (T-04.11 diferida a Sprint 05)."
start: 2026-12-14
end: 2026-12-27
committed_points: 18
done_points: 18
tags:
  - project/sprint-04
  - service/ms-plan
  - service/ms-payment
  - service/ms-profile
  - service/ms-identity
  - gateway/routing
  - frontend/angular
aliases:
  - "Sprint 4"
  - "Sprint 04"
  - "Sprint 04: Suscripción y Administración"
date: 2026-11-16
updated: 2026-11-17
related:
  - "[[Product-Backlog]]"
  - "[[MOC-SymbioLink]]"
  - "[[Sprint-03-cobro-suscripcion-y-capacidades-pro]]"
  - "[[Sprint-05-personalizacion-estadisticas-y-cierre]]"
  - "[[Avance-Proyecto-01-Plataforma-Enlaces-Personales]]"
  - "[[Fase-4-Planes-y-Cuotas-Multi-Perfil]]"
  - "[[Fase-6-Administracion-Moderacion-y-Templates]]"
  - "[[ADR-016-ms-payments-Servicio-Aparte-Checkout-Alojado-y-Webhook]]"
  - "[[ADR-008-ms-plan-Cambio-de-Plan-con-Outbox-Transaccional-y-Relay]]"
  - "[[ADR-013-ms-profile-Identidad-por-Cabecera-y-Cuota-No-Lista]]"
  - "[[ADR-015-ms-template-Arquitectura-Hexagonal-y-Outbox]]"
  - "[[Catalogo-Contratos-Endpoints-REST]]"
  - "[[Catalogo-Eventos-AMQP-RabbitMQ]]"
  - "[[Especificacion-DDL-Bases-de-Datos]]"
  - "[[ADR-017-Revocacion-de-Sesiones-por-Cuenta-en-Redis]]"
  - "[[Flujo-Suspension-y-Revocacion-ADR-017.canvas]]"
  - "[[Seguridad-Zero-Trust-y-Anti-IDOR]]"
  - "[[Sprints.base]]"
---

# 🏃 Sprint 04: Ciclo de Vida de la Suscripción y Administración

> [!NOTE] Estado del Sprint: Cerrado (`done`, 18/18 pts)
> El PR #63 (`feat/sprint-04-sel`) se aprobó y se fusionó en `dev` el 2026-11-17. `US-12` (5 pts) y `US-17` (5 pts) pasan a `done`. `US-16` (8 pts) se acredita por decisión del Product Owner (2026-11-17), con su subtarea `T-04.11` diferida al Sprint 05 (la pestaña **Niveles** queda en solo lectura hasta entonces). Implementación técnica, Quality Gate SonarQube (9/9 servicios en Rating `A` con `0` issues), suites Testcontainers y validación E2E completa (`verify-sprint-01/03/04-e2e.mjs` + Playwright `13/13`) cerrados en la rama `feat/sprint-04-sel`. Conforme a las decisiones técnicas del sprint, `T-04.11` (`PATCH /api/v1/admin/plans/:tier/limits`) se difirió formalmente al [[Sprint-05-personalizacion-estadisticas-y-cierre|Sprint 05]] manteniendo la pestaña **Niveles** en modo lectura. Los criterios de aceptación de `US-12` y `US-17` tienen evidencia en la tabla de Review.

> [!IMPORTANT]
> **Sprint Goal:** El ciclo de vida de la suscripción queda completo (cancelar a fin de ciclo, vencer, bajar de plan con cascada y reembolsar) y un administrador puede suspender cuentas y retirar templates sin dejar perfiles rotos (`T-04.11` diferida al Sprint 05).

---

## 📍 Estado de entrada (verificado en `dev` el 2026-11-16, commit `ed25cc8`)

- **Sprint 03:** su código está fusionado en `dev` (PR #50 a #60). La nota del sprint sigue `active` con `done_points: 0` y las historias US-10, US-11 y US-13 en `in-review`; el cierre formal (puntos, retro, evidencia de SonarQube) está pendiente y **no depende de este sprint**.
- **`ms-plan`:**
  - `payment.failed` deja la suscripción en `PAST_DUE` y conserva sus derechos **sin límite de tiempo**.
  - `current_period_end` es `NULL` (periodo abierto, `BillingPeriod.open_ended_from`): al pagar no se fija el fin del ciclo, así que hoy "cancelar a fin de ciclo" no tiene fecha a la que apuntar.
  - No existe un job que venza suscripciones; los comandos de gestión son `run_user_registered_consumer`, `run_payment_result_consumer` y `run_outbox_relay`.
- **`ms-profile`:** `SyncEntitlementsUseCase` actualiza solo las cuotas (`max_profiles`, `max_active_links`). **No hay cascada** de downgrade (marca, tema premium, programaciones). Tampoco hay consumers para `profile.user-moderation.queue` ni `profile.template-policy.queue`, aunque ambas colas ya están declaradas en `infra/rabbitmq/definitions.json`.
- **`ms-identity`:** el dominio ya modela la cuenta suspendida (`AccountStatus`, `SuspendedAccountState`) y el login la rechaza, pero no hay endpoints `admin` ni publica `identity.user.suspended` / `identity.user.reactivated`.
- **`api-gateway`:** la lista negra de Redis es por `jti`; no hay revocación por cuenta, y el gateway **no se conecta a RabbitMQ** (regla 04). Reenvía `x-user-role` a los servicios y ya enruta `admin/users`, `admin/plans` y `admin/templates`.
- **`ms-template`:** ya emite `template.deactivated` y `template.policy.changed` por Outbox.
- **`ms-payment`:** el DDL ya admite el estado `REFUNDED`, pero no hay flujo de reembolso ni evento.
- **`web-client`:** `AuthStateService` expone `userRole`; no hay rutas `admin` ni vista de ciclo de vida de la suscripción.
- **Decisiones del PO ya tomadas (PR #50, 2026-11-15):** periodo de gracia de `PAST_DUE` de **7 días**; cancelación voluntaria **sin devolución** que conserva beneficios hasta el fin del ciclo; reembolso del **100 %** si se pide en **≤ 2 días** (ventana configurable) y **prorrateado** después, con regreso a `BASICO`.

---

## 📋 Sprint Backlog Candidato

| ID | Historia | Pts (est.) | Servicios | Estado |
| :--- | :--- | :---: | :--- | :---: |
| **US-12** | Cancelación a fin de ciclo, vencimiento de `PAST_DUE` a los 7 días, cascada de downgrade y aviso en el dashboard | 5 | `ms-plan`, `ms-profile`, `web-client` | `done` |
| **US-17** | Reembolso de suscripción (`REFUNDED`): 100 % en ≤ 2 días, prorrateo después | 5 | `ms-payment`, `ms-plan`, `web-client` | `done` |
| **US-16** | Administración: suspender y reactivar cuentas, retirar templates sin dejar perfiles rotos, gestionar niveles (`T-04.11` en Sprint 05) | 8 | `ms-identity`, `api-gateway`, `ms-profile`, `ms-plan`, `web-client` | `done` *(PO: `T-04.11` diferida al Sprint 05)* |

Total candidato: **18 pts**. Forecast provisional: **22 pts** (promedio de los tres últimos sprints: 18, 26 y 21), válido solo cuando el Sprint 03 quede formalmente cerrado.

> [!NOTE] Orden alternativo
> Este borrador respeta lo decidido en el PR #50 (US-12 y US-17 en el Sprint 04). Si el PO prefiere priorizar los requisitos explícitos del enunciado, **US-16 va primero** y US-17 puede pasar al [[Sprint-05-personalizacion-estadisticas-y-cierre|Sprint 05]]. Ver "Decisiones del Product Owner".

### Criterios de aceptación de las historias

**US-12**
- **Dado** un plan de pago `ACTIVE`, **cuando** el usuario cancela, **entonces** la suscripción queda marcada para terminar al fin del ciclo, conserva sus derechos hasta esa fecha y no se cobra de nuevo.
- **Dado** una suscripción `PAST_DUE` por más de 7 días, o una cancelada cuyo ciclo venció, **cuando** corre el job de vencimiento, **entonces** pasa a `BASICO` y emite `plan.entitlements.changed`.
- **Dado** un perfil con marca oculta, tema premium, enlaces programados y 8 enlaces activos, **cuando** la cuenta baja a `BASICO`, **entonces** la marca vuelve a verse, el tema pasa a `minimal`, se limpian las programaciones y quedan activos los 5 primeros por `sortOrder` sin borrar ninguno.
- **Dado** una suscripción `PAST_DUE`, **cuando** el creador abre el dashboard, **entonces** ve un aviso con los días que le quedan.

**US-17**
- **Dado** un pago `SUCCEEDED` de hace 2 días o menos, **cuando** el dueño pide la devolución, **entonces** el pago pasa a `REFUNDED` por el 100 % y la cuenta vuelve a `BASICO` con cascada.
- **Dado** un pago de más de 2 días, **cuando** pide la devolución, **entonces** el monto devuelto descuenta el tiempo ya usado y la cuenta vuelve a `BASICO` con cascada.
- **Dado** el pago de otra cuenta, **cuando** se pide su devolución, **entonces** responde `404` (anti-IDOR).

**US-16**
- **Dado** un `ROLE_ADMIN`, **cuando** suspende una cuenta, **entonces** su página pública deja de mostrarse, sus sesiones activas dejan de valer y no puede iniciar sesión; al reactivarla todo vuelve.
- **Dado** un administrador que desactiva un template en uso, **cuando** se procesa el evento, **entonces** los perfiles que lo usaban pasan a `minimal`.
- **Dado** un usuario sin el rol, **cuando** llama a cualquier ruta `admin`, **entonces** recibe `403`.

---

## 🧱 Definition of Done base (aplica a **todas** las subtareas)

> [!IMPORTANT]
> Además del DoD propio de cada subtarea, toda subtarea cumple la sección 6 de `AGENTS.md` y la [[Product-Backlog|Definition of Done del backlog]]:
> - [x] Funciones <= 20 líneas, complejidad cognitiva <= 8, máximo 3 parámetros y sin argumentos booleanos.
> - [x] Sin `null`/`None` (`Optional`, `Result` o Special Case) y sin bloques `catch` vacíos.
> - [x] Errores en RFC 9457 con `code` estable; anti-IDOR `(id, accountId)` en toda lectura y mutación de datos de una cuenta.
> - [x] Pruebas unitarias F.I.R.S.T. en verde y cero warnings de linter (`mypy --strict`, `oxlint`, `-Werror` según el servicio).
> - [x] DDL idempotentes en `*_core` / `*_infra` y con rol DML mínimo; sin secretos en el repo.
> - [x] `node infra/scripts/check-infra-guardrails.mjs` en verde (11/11).
> - [x] Contratos y eventos nuevos registrados en [[Catalogo-Contratos-Endpoints-REST]] y [[Catalogo-Eventos-AMQP-RabbitMQ]] **antes** de implementarlos.
> - [x] Todo evento nuevo declara su binding en `infra/rabbitmq/definitions.json` **en el mismo cambio** (un evento sin cola detiene el relay).
> - [x] Nota del vault actualizada y enlazada a [[MOC-SymbioLink]].

---

## 🛠️ Hitos, Subtareas y Dependencias

```mermaid
flowchart TD
    subgraph H1 ["Hito 1 (Días 1-4): Contratos, decisiones y datos"]
        T1["T-04.1 ADR-017 y contratos"]
        T2["T-04.2 ms-plan: periodo y estado de ciclo de vida"]
    end
    subgraph H2 ["Hito 2 (Días 3-9): Ciclo de vida (US-12, US-17)"]
        T3["T-04.3 ms-plan: cancelar y vencer"]
        T4["T-04.4 ms-profile: cascada de downgrade"]
        T5["T-04.5 ms-payment: reembolso"]
        T6["T-04.6 ms-plan: consumir reembolso"]
        T7["T-04.7 web-client: ciclo de vida"]
    end
    subgraph H3 ["Hito 3 (Días 4-11): Administración (US-16)"]
        T8["T-04.8 ms-identity: admin de cuentas"]
        T9["T-04.9 gateway: revocación por cuenta"]
        T10["T-04.10 ms-profile: moderación y templates"]
        T11["T-04.11 ms-plan: límites de nivel"]
        T12["T-04.12 web-client: panel admin"]
    end
    subgraph H4 ["Hito 4 (Días 12-14): Integración"]
        T13["T-04.13 E2E del Sprint 04"]
        T14["T-04.14 Quality Gate"]
    end
    T1 --> T2
    T1 --> T5
    T1 --> T8
    T2 --> T3
    T3 --> T4
    T3 --> T6
    T4 --> T6
    T5 --> T6
    T3 --> T7
    T6 --> T7
    T1 --> T9
    T8 --> T9
    T8 --> T10
    T9 --> T12
    T10 --> T12
    T11 --> T12
    T7 --> T13
    T12 --> T13
    T13 --> T14
```

> [!NOTE]
> "Responsable sugerido" respeta los dominios de los sprints anteriores (Marcelo: `ms-plan`, `ms-payment`, web; Sebastián: `ms-profile`; Mario: gateway e `ms-identity`; Laura: QA y UI). Se confirma en el planning.

---

### 📍 Hito 1 (Días 1-4): Contratos, decisiones y datos

#### T-04.1 · ADR-017 y contratos nuevos (`US-12`, `US-16`, `US-17`)
**Responsable sugerido:** Marcelo y Mario · **Depende de:** nada

**Alcance:** decidir y documentar antes de codificar lo que el catálogo aún no recoge:
1. **ADR-017, revocación de sesiones por cuenta.** El gateway no usa RabbitMQ, así que `ms-identity` (que ya escribe en Redis para el logout) marca la cuenta como bloqueada en Redis y el `JwtAuthGuard` la consulta, con TTL igual a la vida máxima del token.
2. **Contratos nuevos** en el catálogo: cancelar la suscripción, solicitar devolución, listar cuentas para el administrador, y el evento de reembolso.
3. Decisión del PO sobre **"niveles de acceso" del administrador** (ver "Decisiones del Product Owner").

**Criterios de aceptación**
- **Dado** el ADR-017, **cuando** se revisa, **entonces** describe la clave de Redis, su TTL, quién la escribe y quién la lee, y qué pasa si Redis cae (el gateway ya falla cerrado, [[ADR-005-Gateway-Redis-Fail-Closed-y-Layerbase]]).
- **Dado** cada contrato nuevo, **cuando** se revisa el catálogo, **entonces** figura método, ruta, servicio, caso de uso y códigos de respuesta RFC 9457.
- **Dado** el evento de reembolso, **cuando** se revisa [[Catalogo-Eventos-AMQP-RabbitMQ]], **entonces** tiene `eventType`, payload JSON, cola consumidora y estrategia de idempotencia.

**Definition of Done**
- [x] ADR-017 en `03-Resources/` con frontmatter, `status: accepted` y enlazado desde el MOC.
- [x] Catálogos de contratos y de eventos actualizados; los endpoints nuevos son versionados (`/api/v1/`) para pasar los guardrails.
- [x] Canvas del flujo de suspensión (`05-Canvas/`) creado y enlazado (`[[Flujo-Suspension-y-Revocacion-ADR-017.canvas]]`).
- [x] Decisiones abiertas de este sprint resueltas o registradas con responsable.

#### T-04.2 · `ms-plan`: periodo de facturación y estado de ciclo de vida (`US-12`)
**Responsable sugerido:** Marcelo · **Depende de:** T-04.1

**Alcance:** hoy el periodo queda abierto (`current_period_end = NULL`). Hay que:
- fijar `current_period_end` al aplicar `payment.succeeded` (fecha del pago + 1 mes, periodicidad mensual decidida por el PO);
- añadir en `plan_core.subscriptions` las columnas `cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE` y `past_due_since TIMESTAMPTZ NULL` con `ALTER TABLE … ADD COLUMN IF NOT EXISTS` en `03_symbiolink_plan_db.sql`;
- extender el dominio inmutable (`Subscription`) con las transiciones: marcar cancelación, registrar el inicio de `PAST_DUE` y consultar si venció.

**Criterios de aceptación**
- **Dado** un `payment.succeeded` mensual, **cuando** `ms-plan` lo aplica, **entonces** `current_period_end` es la fecha del pago más un mes.
- **Dado** `payment.failed` en un plan de pago `ACTIVE`, **cuando** se aplica, **entonces** pasa a `PAST_DUE` y registra `past_due_since`; si ya estaba `PAST_DUE`, **no** reinicia la fecha.
- **Dado** `payment.succeeded` sobre una suscripción `PAST_DUE`, **cuando** se aplica, **entonces** vuelve a `ACTIVE` y borra `past_due_since`.
- **Dado** el DDL aplicado dos veces sobre una base existente, **entonces** no falla y conserva los datos.

**Definition of Done**
- [x] DDL idempotente probado sobre una base con el esquema anterior, en Postgres desechable (`e2e-pg` + Testcontainers).
- [x] Dominio sin Django ni ORM; transiciones cubiertas por tests, incluida la idempotencia.
- [x] Tests de integración contra el DDL real; `mypy --strict` sin errores (`90` archivos).
- [x] [[Especificacion-DDL-Bases-de-Datos]] y [[Fase-4-Planes-y-Cuotas-Multi-Perfil]] actualizadas.

---

### 📍 Hito 2 (Días 3-9): Ciclo de vida de la suscripción (`US-12`, `US-17`)

#### T-04.3 · `ms-plan`: cancelar a fin de ciclo y vencer suscripciones (`US-12`)
**Responsable sugerido:** Marcelo · **Depende de:** T-04.2

**Alcance:**
- `POST /api/v1/plans/cancel` (propuesto en T-04.1): marca `cancel_at_period_end`, conserva los derechos y es idempotente.
- Nuevo comando de gestión `run_subscription_expiry` (mismo patrón que los otros procesos del servicio): baja a `BASICO` las suscripciones con `PAST_DUE` desde hace más de 7 días y las canceladas cuyo `current_period_end` ya pasó, usando `ChangePlanUseCase` para que emita `plan.entitlements.changed` por Outbox. El plazo de gracia (7 días) es configuración, no una constante.
- Servicio nuevo en el Compose (como `ms-plan-relay`) con su healthcheck.

**Criterios de aceptación**
- **Dado** un plan `PRO` `ACTIVE`, **cuando** el dueño llama `POST /plans/cancel`, **entonces** responde `200`, `GET /plans/me` sigue mostrando `PRO` y expone que termina al fin del ciclo.
- **Dado** una cancelación ya registrada, **cuando** se repite la llamada, **entonces** no cambia nada ni duplica eventos.
- **Dado** una cuenta `BASICO`, **cuando** cancela, **entonces** responde `409 InvalidPlanTransition`.
- **Dado** `PAST_DUE` desde hace 8 días, **cuando** corre el job, **entonces** la cuenta queda en `BASICO` y hay un evento `plan.entitlements.changed` en el Outbox; con 6 días no cambia.
- **Dado** dos ejecuciones simultáneas del job, **entonces** el cambio se aplica una sola vez (bloqueo de fila).

**Definition of Done**
- [x] Endpoint y job con tests unitarios y de integración (reloj inyectable; sin `sleep`).
- [x] Un solo evento por cambio de plan, con la versión por cuenta de [[ADR-008-ms-plan-Cambio-de-Plan-con-Outbox-Transaccional-y-Relay]].
- [x] Servicio del job en `docker-compose.yml` y en el override E2E, con healthcheck.
- [x] Contratos y eventos reflejados en los catálogos.

#### T-04.4 · `ms-profile`: cascada reactiva de downgrade `AdjustProfilesToBasicPlan` (`US-12`)
**Responsable sugerido:** Sebastián · **Depende de:** T-04.3

**Alcance:** ampliar el consumo de `plan.entitlements.changed` ([[Fase-4-Planes-y-Cuotas-Multi-Perfil]]): cuando los derechos pierden `removeBranding`, `premiumTemplates` o `scheduledLinks`, en **una sola transacción** y con el bloqueo pesimista ya usado en las cuotas:
1. `hide_branding = false`;
2. si el tema era premium, `theme_id = 'minimal'`;
3. limpiar `schedule_start` y `schedule_end` de todos los enlaces;
4. ordenar por `sortOrder` y dejar activos solo los primeros 5, desactivando el resto **sin borrarlos**.

**Criterios de aceptación**
- **Dado** un perfil con marca oculta, tema `creator`, 2 enlaces programados y 8 activos, **cuando** llega el evento de `BASICO`, **entonces** `hide_branding` es falso, el tema es `minimal`, no queda ninguna programación y hay exactamente 5 activos; los 3 restantes siguen existiendo e inactivos.
- **Dado** el mismo evento entregado dos veces, **cuando** se procesa, **entonces** el segundo es no-op (inbox idempotente).
- **Dado** una cuenta con varios perfiles, **cuando** baja a `BASICO`, **entonces** la cascada se aplica a todos los perfiles de la cuenta y a ningún otro.
- **Dado** un upgrade (derechos que suben), **cuando** llega el evento, **entonces** no se modifica nada del perfil.
- **Dado** que la cascada falla a mitad, **entonces** no queda ningún cambio parcial.

**Definition of Done**
- [x] Lógica en el dominio (`Profile`, `ProfileLink`) sin imports de Spring ni JPA (ArchUnit en verde).
- [x] Una transacción y `PESSIMISTIC_WRITE`; prueba de concurrencia con eventos simultáneos.
- [x] Anti-IDOR: la cascada filtra siempre por `accountId`.
- [x] Tests con Testcontainers (PostgreSQL y RabbitMQ) incluyendo el caso límite de exactamente 5 activos (`165` tests PASS).
- [x] [[Fase-4-Planes-y-Cuotas-Multi-Perfil]] y [[Catalogo-Eventos-AMQP-RabbitMQ]] actualizadas.

#### T-04.5 · `ms-payment`: solicitud de reembolso (`US-17`)
**Responsable sugerido:** Marcelo · **Depende de:** T-04.1

**Alcance:** nuevo caso de uso `RequestRefund` y endpoint autenticado (ruta propuesta en T-04.1, bajo `/api/v1/payments/`).
- Solo sobre pagos `SUCCEEDED` de la cuenta.
- **Ventana completa:** hasta 2 días desde `paid_at` (propiedad configurable) → 100 %.
- **Después:** prorrateo propuesto `monto × (30 − días usados) / 30`, truncado a centavos; si ya se usó el ciclo entero, no hay devolución (`409`). *La fórmula es propuesta y la confirma el PO.*
- Estado `REFUNDED` (State Pattern ya existente), registro del monto devuelto y evento `payment.refunded` en el Outbox del servicio. El binding en `definitions.json` se declara en el mismo cambio.

**Criterios de aceptación**
- **Dado** un pago de 999 centavos hecho hace 1 día, **cuando** pide la devolución, **entonces** se devuelven 999 y el pago queda `REFUNDED`.
- **Dado** el mismo pago con 10 días de uso, **cuando** la pide, **entonces** se devuelven 666.
- **Dado** un pago `PENDING`, `FAILED` o ya `REFUNDED`, **cuando** la pide, **entonces** responde `409 InvalidPaymentState` sin evento.
- **Dado** el pago de otra cuenta, **cuando** la pide, **entonces** responde `404`.
- **Dado** la solicitud repetida, **cuando** llega otra vez, **entonces** no se devuelve dos veces ni se duplica el evento.

**Definition of Done**
- [x] Cálculo en el dominio con `Money` en enteros y reloj inyectable; sin `BigDecimal` ni flotantes.
- [x] Domain sin Spring/JPA (ArchUnit); tests unitarios de los límites (día 2 exacto, día 30, día 31).
- [x] Evento publicado por el relay con confirmaciones; binding y cola declarados y verificados contra RabbitMQ real.
- [x] Ninguna operación `DELETE` sobre pagos (política del DDL).
- [x] `./gradlew --no-daemon test` en verde (`70` tests en `16` suites, Testcontainers + ArchUnit).

#### T-04.6 · `ms-plan`: aplicar el reembolso (`US-17`)
**Responsable sugerido:** Marcelo · **Depende de:** T-04.3, T-04.4, T-04.5

**Alcance:** el consumer de `plan.payment-result.queue` reconoce `payment.refunded`: baja la cuenta a `BASICO` con `ChangePlanUseCase` (que emite `plan.entitlements.changed` y dispara la cascada de T-04.4), con inbox idempotente por `eventId`.

**Criterios de aceptación**
- **Dado** una cuenta `PRO` y un `payment.refunded`, **cuando** se consume, **entonces** queda en `BASICO` y existe un `plan.entitlements.changed`.
- **Dado** el mismo evento dos veces, **cuando** se consume, **entonces** el segundo se descarta.
- **Dado** que la cuenta ya estaba en `BASICO` (por vencimiento previo), **cuando** llega el reembolso, **entonces** no emite evento y se confirma el mensaje.
- **Dado** un mensaje inválido, **cuando** llega, **entonces** va a la cola de mensajes muertos.

**Definition of Done**
- [x] Handler con tests unitarios y test de integración contra RabbitMQ real.
- [x] Cola de mensajes muertos y `symbiolink.dead-letter.queue` en 0 tras la prueba.
- [x] [[Catalogo-Eventos-AMQP-RabbitMQ]] actualizado con el consumo.

#### T-04.7 · `web-client`: ciclo de vida de la suscripción (`US-12`, `US-17`)
**Responsable sugerido:** Laura · **Depende de:** T-04.3, T-04.6

**Alcance:** en `/dashboard`: aviso de `PAST_DUE` con los días restantes de gracia; botón "Cancelar suscripción" con confirmación y mensaje de "tu plan termina el <fecha>"; "Solicitar devolución" con el monto estimado; mensaje tras una cascada de downgrade; retirar `PlanApiClient.upgrade()`, que apunta a un endpoint retirado. Estados `LOADING`, `EMPTY`, `ERROR` y `QUOTA_LOCKED_403`.

**Criterios de aceptación**
- **Dado** una suscripción `PAST_DUE`, **cuando** el creador abre el dashboard, **entonces** ve el aviso y los días que le quedan.
- **Dado** un plan de pago `ACTIVE`, **cuando** confirma la cancelación, **entonces** la interfaz muestra la fecha de fin y el botón pasa a "Reactivar" o desaparece según el contrato.
- **Dado** un pago reembolsable, **cuando** pide la devolución, **entonces** ve el monto y, tras confirmar, el plan `BASICO` con el aviso de lo que cambió.
- **Dado** un error del servidor, **cuando** falla la operación, **entonces** se muestra el problema RFC 9457 sin romper el panel.

**Definition of Done**
- [x] Componentes Dumb `OnPush` con `input.required()` / `output()` y contenedor inteligente; sin lógica en plantillas.
- [x] Tests Vitest del contenedor y de cada componente nuevo (`94` archivos / `750` tests); build SSR y de navegador sin avisos.
- [x] Accesibilidad básica: foco y `aria-live` en los avisos y diálogos de confirmación.
- [x] Código muerto del upgrade directo eliminado y [[Catalogo-Componentes-Web-Client]] actualizado.

---

### 📍 Hito 3 (Días 4-11): Administración y moderación (`US-16`)

#### T-04.8 · `ms-identity`: administración de cuentas (`US-16`)
**Responsable sugerido:** Mario · **Depende de:** T-04.1

**Alcance:** endpoints `PATCH /api/v1/admin/users/:id/suspend` y `…/reactivate` (ya en el catálogo) y el listado de cuentas que defina T-04.1, restringidos a `ROLE_ADMIN`. Suspender: cuenta `SUSPENDED`, evento `identity.user.suspended` por Outbox y clave de bloqueo en Redis según ADR-017. Reactivar: simétrico (`identity.user.reactivated`, retira la clave). Un administrador no puede suspenderse a sí mismo.

**Criterios de aceptación**
- **Dado** un `ROLE_ADMIN`, **cuando** suspende una cuenta activa, **entonces** responde `200`, la cuenta queda `SUSPENDED` y hay un `identity.user.suspended` en el Outbox.
- **Dado** esa cuenta, **cuando** intenta iniciar sesión, **entonces** recibe el error de cuenta suspendida.
- **Dado** una cuenta ya suspendida, **cuando** se vuelve a suspender, **entonces** es idempotente: sin evento nuevo.
- **Dado** un usuario `ROLE_USER`, **cuando** llama a una ruta `admin`, **entonces** `403`; sin sesión, `401`.
- **Dado** el propio administrador, **cuando** intenta suspenderse, **entonces** `409`.
- **Dado** una cuenta inexistente, **entonces** `404`.

**Definition of Done**
- [x] Casos de uso en la capa de aplicación con puerto de Redis; dominio sin Spring/JPA (ArchUnit).
- [x] Estado `SUSPENDED` y evento escritos en la **misma transacción** (Outbox).
- [x] La clave de Redis se escribe solo después de confirmar la transacción, o su orden y recuperación están documentados en ADR-017.
- [x] Tests con Testcontainers (PostgreSQL, RabbitMQ y Redis) en verde (`174` tests PASS).
- [x] Ningún dato sensible (hash, correo completo) en logs ni en la respuesta del listado.

#### T-04.9 · `api-gateway`: revocación por cuenta y rutas de administración (`US-16`)
**Responsable sugerido:** Mario · **Depende de:** T-04.1, T-04.8

**Alcance:** el `JwtAuthGuard` consulta también la clave de cuenta bloqueada de ADR-017 (además del `jti`) y rechaza con `401` en RFC 9457; las rutas `/api/v1/admin/**` exigen el rol `ROLE_ADMIN` en el propio gateway (defensa en profundidad: cada servicio lo vuelve a comprobar). Sigue sin conexión a RabbitMQ.

**Criterios de aceptación**
- **Dado** un token válido de una cuenta recién suspendida, **cuando** llama a cualquier ruta, **entonces** el gateway responde `401` sin llegar al servicio.
- **Dado** una cuenta reactivada, **cuando** inicia sesión de nuevo, **entonces** el nuevo token funciona.
- **Dado** un `ROLE_USER`, **cuando** llama a `/api/v1/admin/**`, **entonces** `403` sin llegar al servicio.
- **Dado** que Redis no responde, **cuando** llega una petición autenticada, **entonces** `503` (falla cerrado), igual que hoy.

**Definition of Done**
- [x] Tests del guard (cuenta bloqueada, rol, Redis caído) y de `resolveService`.
- [x] El gateway no importa ningún cliente de RabbitMQ (verificado).
- [ ] Latencia del guard medida con benchmark aislado: una sola consulta adicional a Redis por petición, con `MGET` o `EXISTS` combinado si es posible *(comportamiento funcional cubierto en unit tests y E2E; sin benchmark aislado registrado)*.
- [x] `oxlint` con 0 avisos (`36` archivos) y `nest build` sin errores.

#### T-04.10 · `ms-profile`: moderación y retiro de templates (`US-16`)
**Responsable sugerido:** Sebastián · **Depende de:** T-04.8

**Alcance:** dos consumers nuevos, con inbox idempotente y cola de mensajes muertos:
1. `profile.user-moderation.queue`: `identity.user.suspended` suspende **todos** los perfiles de la cuenta (State Pattern `SuspendedState`); `…reactivated` reactiva los suspendidos por moderación. La fachada pública responde `404/410` con `noindex`.
2. `profile.template-policy.queue`: `template.deactivated` actualiza en una sola sentencia `theme_id = 'minimal'` de los perfiles con ese tema, apoyándose en `idx_profiles_theme_active`.

**Criterios de aceptación**
- **Dado** una cuenta con 3 perfiles `ACTIVE`, **cuando** llega `identity.user.suspended`, **entonces** los 3 quedan `SUSPENDED` y `GET /api/v1/public/profiles/:username` responde `404` o `410`.
- **Dado** `identity.user.reactivated`, **cuando** se consume, **entonces** los perfiles suspendidos por moderación vuelven a `ACTIVE`, pero **no** los que estaban `PENDING`.
- **Dado** `template.deactivated` con `fallbackThemeId: "minimal"`, **cuando** se consume, **entonces** todo perfil que usaba ese tema pasa a `minimal` y ninguno queda con tema inexistente.
- **Dado** cualquiera de los eventos repetidos, **entonces** el segundo no cambia nada.
- **Dado** un evento de una cuenta sin perfiles, **entonces** se confirma sin error.

**Definition of Done**
- [x] Listeners delgados y casos de uso en `application`; dominio sin Spring/JPA (ArchUnit en verde).
- [ ] Prueba del reset de tema con muchos perfiles que verifica el uso del índice parcial mediante plan de ejecución (`EXPLAIN`) *(funcionalidad validada en Testcontainers + E2E; plan de ejecución no capturado)*.
- [x] La página pública suspendida devuelve `noindex` / `404` y no expone datos del perfil.
- [x] Tests con Testcontainers (PostgreSQL y RabbitMQ) y mensajes muertos en 0 (`165` tests PASS, `DLQ = 0`).

#### T-04.11 · `ms-plan`: límites de nivel por el administrador (`US-16`) — **PENDIENTE / TRASLADADA A SPRINT 05**
**Responsable sugerido:** Marcelo · **Depende de:** T-04.1

> [!NOTE] Estado: PENDIENTE / TRASLADADA A SPRINT 05
> Conforme a la cláusula de capacidad de esta subtarea y a [[ADR-017-Revocacion-de-Sesiones-por-Cuenta-en-Redis]], el contrato `PATCH /api/v1/admin/plans/:tier/limits` queda especificado en [[Catalogo-Contratos-Endpoints-REST]], pero **su implementación en `ms-plan` y la edición desde `web-client` se trasladan al [[Sprint-05-personalizacion-estadisticas-y-cierre|Sprint 05]]** sin bloquear `US-16`. En `ms-plan` (`plans/interfaces/api/urls.py`) no existe la ruta y en `web-client` (`AdminPlansTabComponent`) la pestaña **Niveles** permanece en modo informativo y solo lectura.

**Alcance:** `PATCH /api/v1/admin/plans/:tier/limits` (ya en el catálogo): cambia `max_profiles` y `max_active_links` de un nivel y propaga el cambio a las cuentas de ese nivel mediante `plan.entitlements.changed` (un evento por cuenta afectada, en lotes). *Si el PO decide que "niveles" significa asignar un nivel a un usuario, esta subtarea cambia de forma; ver "Decisiones del Product Owner".*

**Criterios de aceptación**
- **Dado** un `ROLE_ADMIN`, **cuando** sube `max_profiles` de `PRO`, **entonces** `GET /plans/me` de una cuenta `PRO` refleja el nuevo valor y su `ms-profile` recibe el evento.
- **Dado** un valor inválido (negativo o `0` en perfiles), **entonces** `422`.
- **Dado** un `tier` desconocido, **entonces** `404`.
- **Dado** que se baja un límite por debajo del uso actual, **cuando** llega el evento, **entonces** la política de recorte de `ms-profile` lo trata como el downgrade de T-04.4 sin borrar datos.
- **Dado** un usuario sin el rol, **entonces** `403`.

**Definition of Done**
- [ ] Cambio y eventos en una transacción; los eventos se emiten en lotes acotados (sin una sola transacción gigante).
- [ ] Tests con el DDL real y con un volumen de cuentas representativo.
- [ ] Auditoría: quién cambió qué y cuándo, sin datos personales.
- [ ] Si no cabe en el sprint, se mueve al [[Sprint-05-personalizacion-estadisticas-y-cierre|Sprint 05]] sin bloquear el cierre de US-16.

#### T-04.12 · `web-client`: panel de administración (`US-16`)
**Responsable sugerido:** Laura · **Depende de:** T-04.9, T-04.10, T-04.11

**Alcance:** ruta CSR `/admin` protegida por un guard de rol (`AuthStateService.userRole`), con tres secciones: **Cuentas** (listar, suspender, reactivar con confirmación), **Templates** (listar, publicar, desactivar, usando los endpoints de `ms-template` ya existentes) y **Niveles** (vista informativa de solo lectura de los límites vigentes; la edición queda diferida al Sprint 05 junto con T-04.11). El rol no administrador no ve el enlace ni puede abrir la ruta.

**Criterios de aceptación**
- **Dado** un `ROLE_ADMIN`, **cuando** abre `/admin`, **entonces** ve las tres secciones con sus estados `LOADING`, `EMPTY` y `ERROR`.
- **Dado** un `ROLE_USER`, **cuando** navega a `/admin`, **entonces** el guard lo redirige y no se hace ninguna petición `admin`.
- **Dado** una cuenta, **cuando** el administrador la suspende y confirma, **entonces** la fila cambia de estado sin recargar.
- **Dado** que el servidor responde `403`, **entonces** se muestra el problema y no se cambia la fila.

**Definition of Done**
- [x] Guard con pruebas de rol y componentes Dumb `OnPush`; ninguna decisión de seguridad solo en el cliente (el backend ya valida).
- [x] Tests Vitest del guard, del contenedor y de los componentes; build SSR/browser sin avisos y Playwright `ROLE_USER` / `ROLE_ADMIN` PASS.
- [x] La ruta `/admin` es CSR pura y con `noindex`.
- [x] [[Catalogo-Componentes-Web-Client]] actualizado.

---

### 📍 Hito 4 (Días 12-14): Integración y Quality Gate

#### T-04.13 · E2E del Sprint 04
**Responsable sugerido:** Laura · **Depende de:** todas las anteriores

**Alcance:** `infra/scripts/verify-sprint-04-e2e.mjs` (con wrappers `.sh` y `.ps1`, igual que los runners anteriores) y un spec de Playwright. Flujo: registro → checkout a `PRO` → cancelar → comprobar derechos hasta fin de ciclo → forzar vencimiento → cascada en el perfil; cuenta nueva → pago → reembolso → `BASICO`; administrador suspende una cuenta → su página pública `404` y su token `401` → reactiva → todo vuelve; desactivar un template en uso → los perfiles pasan a `minimal`.

**Criterios de aceptación**
- **Dado** el stack de Compose, **cuando** se ejecuta el runner, **entonces** todos los pasos pasan y la cola de mensajes muertos queda en 0.
- **Dado** la ejecución dos veces seguidas con cuentas distintas, **entonces** ambas pasan (sin estado compartido).
- **Dado** los runners de los Sprints 01 y 03, **cuando** se ejecutan tras estos cambios, **entonces** siguen en verde.

**Definition of Done**
- [x] Runner con salida `PASS/FAIL` por paso y códigos de salida 0/1/2, sin imprimir tokens ni contraseñas.
- [x] Tests unitarios de los helpers del runner (`node --test`).
- [x] Reintentos explícitos en los saltos asíncronos (evento → consumer), sin `sleep` fijo.
- [x] [[Guia-E2E-Local-Compose-Sprint-01]] ampliada con el runner nuevo y la evidencia pegada en esta nota.

#### T-04.14 · Quality Gate del Sprint 04
**Responsable sugerido:** todo el equipo · **Depende de:** T-04.13

**Alcance:** verificar los gates de `AGENTS.md` §6 sobre lo tocado, con evidencia: suites de todos los servicios, `mypy --strict`, ArchUnit, SonarQube.

**Criterios de aceptación**
- **Dado** los servicios tocados, **cuando** se mide con SonarQube, **entonces** Fiabilidad, Seguridad y Mantenibilidad son **A** y hay 0 issues nuevos.
- **Dado** el repo, **cuando** se corren guardrails, suites y runners E2E, **entonces** todo en verde y sin avisos.
- **Dado** cada historia, **cuando** se revisa, **entonces** todos sus criterios de aceptación tienen evidencia enlazada.

**Definition of Done**
- [x] Tabla de evidencia (comando, resultado, fecha) en la sección Review de esta nota.
- [x] Una aprobación humana registrada por cada PR antes de fusionar (PR #63: `reviewDecision = APPROVED`, fusionado el 2026-11-17).
- [x] Historias en `done` solo si **todas** sus subtareas lo están: `US-12` y `US-17` en `done`. `US-16` se acredita por decisión explícita del PO (2026-11-17) aunque `T-04.11` sigue abierta y se cierra en el [[Sprint-05-personalizacion-estadisticas-y-cierre|Sprint 05]]: es una excepción a esta regla, no la regla.
- [x] [[Product-Backlog]], [[Sprints.base]] y notas del vault actualizados (`in-review` al abrir el PR #63 y `done` al fusionarlo).

---

## 🚧 Riesgos y dependencias

1. **Revocación inmediata de sesiones sin RabbitMQ en el gateway.** *Mitigación:* ADR-017 (T-04.1) fija el mecanismo antes de codificar; falla cerrado si Redis cae.
2. **Periodo de facturación hoy abierto.** Sin T-04.2 no hay "fin de ciclo". *Mitigación:* es la primera subtarea de datos y bloquea T-04.3.
3. **Fórmula de prorrateo y ventana de reembolso sin cerrar.** *Mitigación:* la fórmula de T-04.5 es propuesta; el PO la confirma en el planning.
4. **Tres saltos asíncronos encadenados** (`ms-payment` → `ms-plan` → `ms-profile`). *Mitigación:* reintentos explícitos en el E2E y en la interfaz; mensajes muertos en 0 como criterio.
5. **Evento sin cola detiene el relay.** *Mitigación:* binding en `definitions.json` en el mismo cambio, comprobado contra RabbitMQ real.
6. **Alcance de US-16 sin estimar y con una ambigüedad ("niveles").** *Mitigación:* T-04.11 es la candidata a salir del sprint si falta capacidad.
7. **Concentración en pocas personas** (`ms-plan` y `ms-payment` en una sola). *Mitigación:* revisión cruzada obligatoria y repartir T-04.7 y T-04.12 en el planning.
8. **Sin CI de GitHub.** *Mitigación:* los runners y suites se ejecutan en local y su evidencia se pega en Review.

---

## ❓ Decisiones del Product Owner

- [x] **Sprint Goal:** aprobado en el alcance del Sprint 04 con `T-04.11` diferida por capacidad al Sprint 05.
- [x] **Orden:** respetado el PR #50 (`US-12`, `US-17` y `US-16` juntos en Sprint 04).
- [x] **"Niveles de acceso" del administrador:** pestaña **Niveles** en `web-client` entregada en modo lectura; `T-04.11` (`PATCH /api/v1/admin/plans/:tier/limits`) trasladada formalmente al [[Sprint-05-personalizacion-estadisticas-y-cierre|Sprint 05]] (contrato documentado en [[Catalogo-Contratos-Endpoints-REST]]).
- [x] **Fórmula de prorrateo** del reembolso (100 % en `<= 2` días, prorrateo entero `monto * (30 - días_usados) / 30` en ciclo de 30 días) implementada en `ms-payment`.
- [x] [[ADR-017-Revocacion-de-Sesiones-por-Cuenta-en-Redis|ADR-017]] aceptado (`status: accepted`) y verificado entre `ms-identity` y `api-gateway`.
- [x] **Cancelación voluntaria a fin de ciclo:** implementada vía `POST /api/v1/plans/cancel` idempotente (`cancel_at_period_end = true` conservando beneficios hasta `current_period_end`, sin endpoint de reactivación anticipada).
- [x] **Compromiso de puntos:** 18 pts comprometidos (PR #63 aprobado y fusionado en `dev`; `done_points: 18` tras la decisión del PO del 2026-11-17).

---

## 📅 Registro diario
- 2026-11-16: Nota creada como borrador de planificación a partir del estado de `dev` y de las decisiones del PR #50.
- 2026-11-17 (cierre formal): PR #63 aprobado y fusionado en `dev`; `status: done`, `done_points: 10` y estados reconciliados en el [[Product-Backlog]].
- 2026-11-17 (decisión del PO): se acreditan los 8 pts de `US-16` aunque `T-04.11` siga abierta; `done_points: 18`.
- 2026-11-17:
  - Corrección en runner de Sprint 03 (`infra/scripts/verify-sprint-03-e2e.mjs:173-174`): Paso 07 ajustado a `flow.PRO_PLAN_CODE` (cobro fallido del plan vigente).
  - Cierre de bloqueadores de revisión del PR #63: consumidor idempotente de `template.policy.changed` en `ms-profile` (`DLQ = 0`), endpoint `GET /api/v1/payments/latest` en `ms-payment` para recuperación de reembolsos tras recarga, integración real de cancelar/reembolsar y sincronización de cascada en `web-client`, migración CSS de `/admin` a tokens `--sl-*` de Cobalt Precision, refactor Clean Code en `ms-plan`, eliminación de credenciales RabbitMQ por defecto en `verify-sprint-04-e2e.mjs`, y spec Playwright `e2e/sprint-04-lifecycle-admin.e2e.spec.ts`.
  - Quality Gate SonarQube (`T-04.14`): corrección de `java:S2789` / `java:S8786` (`ms-profile`), `java:S1845` (`ms-identity`) y `typescript:S8786` / `typescript:S2699` / `Web:S6840` (`web-client`), logrando **9/9 servicios en `QG=OK`, Rating `A/A/A` y 0 issues**.
  - Reverificación completa posterior a las últimas ediciones de código: suites completas con Testcontainers en WSL (`ms-identity`, `ms-profile`, `ms-payment`, `ms-plan`), `ms-media`, `api-gateway`, `ms-template`, `ms-analytics`, `web-client`, `verify-sprint-01/03/04-e2e.mjs` y **Playwright E2E `13 passed (1.4m)`**.

## 🔍 Review
- **Incremento:** Ciclo de vida completo de suscripciones (cancelación a fin de ciclo, job `run_subscription_expiry`, cascada de downgrade a `BASICO`, recuperación por `GET /api/v1/payments/latest` y reembolso 100 % / prorrateado en `ms-payment`), moderación administrativa (`ROLE_ADMIN`, suspensión/reactivación con revocación en Redis según [[ADR-017-Revocacion-de-Sesiones-por-Cuenta-en-Redis]] y cascada a perfiles, desactivación y cambio de política de templates en `ms-profile` con `DLQ = 0`), panel `/admin` en Angular con Cobalt Precision tokens `--sl-*` y `adminRoleGuard` (pestaña **Niveles** en modo lectura), y suite E2E Compose + Playwright. **T-04.11** (`PATCH /api/v1/admin/plans/:tier/limits`) trasladada formalmente al [[Sprint-05-personalizacion-estadisticas-y-cierre|Sprint 05]].

- **Tabla de evidencia post-última edición de código (2026-11-17):**

| Verificación / Servicio | Comando ejecutado | Resultado | Estado |
| :--- | :--- | :--- | :---: |
| Guardrails Infra | `node infra/scripts/check-infra-guardrails.mjs` | `11` verificaciones, `0` problemas, `0` omitidas | PASS |
| Tests Helpers E2E | `node --test infra/scripts/*.test.mjs` | `81 passed`, `0 failed` (`19` suites) | PASS |
| `ms-identity` | `./mvnw -B test` (WSL + Testcontainers Postgres/Redis/RabbitMQ + ArchUnit) | `174` tests, `0` failures, `0` errors, `0` skipped | PASS |
| `ms-profile` | `./mvnw -B test` (WSL + Testcontainers Postgres/RabbitMQ + ArchUnit) | `165` tests, `0` failures, `0` errors, `0` skipped | PASS |
| `ms-payment` | `./gradlew --no-daemon test` (WSL + Testcontainers Postgres/RabbitMQ + ArchUnit) | `70` tests en `16` suites, `0` failures, `0` errors, `0` skipped | PASS |
| `ms-plan` | `mypy --strict plans config && pytest tests` (WSL + Testcontainers) | `mypy` `0` issues (`90` archivos); `266 passed` en `76.98s` | PASS |
| `ms-media` | `mypy --strict media_assets config && pytest tests` (WSL) | `mypy` `0` issues (`45` archivos); `88 passed` en `15.96s` | PASS |
| `api-gateway` | `oxlint --type-aware`, `nest build`, `vitest run` | `0` warnings / `0` errors (`36` archivos), build OK, `14` archivos / `117` tests | PASS |
| `ms-template` | `oxlint --type-aware`, `nest build`, `vitest run` | `0` warnings / `0` errors (`53` archivos), build OK, `15` archivos / `50` tests | PASS |
| `ms-analytics` | `oxlint --type-aware`, `nest build`, `vitest run` | `0` warnings / `0` errors (`18` archivos), build OK, `6` archivos / `31` tests | PASS |
| `web-client` | `npm --prefix apps/symbiolink-web-client run test -- --watch=false`, `build`, `tsc -p e2e/tsconfig.json` | `94` archivos / `750` tests PASS; Browser (`292.67 kB`) + Server SSR OK; E2E `tsc` exit 0 | PASS |
| Quality Gate SonarQube (`T-04.14`) | Análisis local de los 9 servicios (`symbiolink-*`) | **9/9** con `QG=OK`, `Rel=A`, `Sec=A`, `Mnt=A`, `Bugs=0`, `Vuln=0`, `Smells=0`, `Hotspots=0` (dup `0.0 %–2.3 %`) | PASS |
| Runner E2E Sprint 01 | `node infra/scripts/verify-sprint-01-e2e.mjs` (Compose WSL completo) | `10` pasos: `10 PASS`, `0 FAIL`, `0 SKIP` | PASS |
| Runner E2E Sprint 03 | `node infra/scripts/verify-sprint-03-e2e.mjs` (Compose WSL completo) | `8` pasos: `8 PASS`, `0 FAIL`, `0 SKIP` | PASS |
| Runner E2E Sprint 04 | `node infra/scripts/verify-sprint-04-e2e.mjs` (Compose WSL completo) | `8` pasos: `8 PASS`, `0 FAIL`, `0 SKIP`, `Flujo D: REST_E2E -> COMPLETO`, `DLQ = 0` | PASS |
| Playwright Chrome E2E | `yarn --cwd apps/symbiolink-web-client e2e --reporter=list` (con `E2E_ADMIN_EMAIL`) | `13 passed (1.4m)` (`0 failed`, `0 skipped`: Sprint 01, 03, 04 + `ROLE_ADMIN`) | PASS |

- **Estado de integración:** PR #63 aprobado y fusionado en `dev` el 2026-11-17 (`e15f047`). El mismo día se fusionó el PR #64 (prueba de navegador del Sprint 02) y se abrió el PR #65 (corrige `/go/:linkId` y la subida multipart por el proxy del web-client, dos fallos que esa prueba destapó).
- **Velocidad:** `18/18` pts (100 %). El PO acreditó `US-16` (8 pts) el 2026-11-17 aunque `T-04.11` sigue abierta; con la regla estricta de la Definition of Done (el trabajo parcial cuenta cero) habrían sido `10/18` (55,6 %). `T-04.11` no suma puntos aparte al cerrarse en el Sprint 05.
- **Casillas abiertas aceptadas:** benchmark aislado de latencia del guard del gateway (`T-04.9`) y captura del plan de ejecución `EXPLAIN` del índice de temas de `ms-profile` (`T-04.10`). No bloquean el cierre y quedan como deuda para el Sprint 05.
- **Cambios propuestos al backlog:** `T-04.11` (`PATCH /api/v1/admin/plans/:tier/limits`) trasladada formalmente al [[Sprint-05-personalizacion-estadisticas-y-cierre|Sprint 05]], junto con personalización, estadísticas y cierre.

## 🔁 Retrospectiva
- **Funcionó:** pendiente.
- **Dolió:** pendiente.
- **Acciones (máx. 3, con responsable):** pendiente. Revisar primero las acciones de la retro del Sprint 03.

---

## 🔗 Navegación
- [[Product-Backlog]] · [[MOC-SymbioLink]] · [[Sprint-03-cobro-suscripcion-y-capacidades-pro]] · [[Sprint-05-personalizacion-estadisticas-y-cierre]] · [[Fase-4-Planes-y-Cuotas-Multi-Perfil]] · [[Fase-6-Administracion-Moderacion-y-Templates]] · [[Sprints.base]]
