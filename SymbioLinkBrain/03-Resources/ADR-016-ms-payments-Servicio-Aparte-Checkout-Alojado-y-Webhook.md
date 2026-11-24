---
title: "ADR-016: Cobro de suscripciones en ms-payments, un servicio aparte con checkout alojado y webhook idempotente"
type: adr
status: accepted
tags:
  - architecture/payments
  - service/ms-payments
  - service/ms-plan
  - security/zero-trust
  - messaging/reliability
aliases:
  - "ADR-016"
date: 2026-11-09
updated: 2026-11-20
related:
  - "[[MOC-SymbioLink]]"
  - "[[ADR-007-ms-plan-Dominio-Inmutable-Strategy-e-Inbox-Idempotente]]"
  - "[[ADR-008-ms-plan-Cambio-de-Plan-con-Outbox-Transaccional-y-Relay]]"
  - "[[ADR-013-ms-profile-Identidad-por-Cabecera-y-Cuota-No-Lista]]"
  - "[[Spec-ms-plan-Fase-4-Cambio-de-Plan]]"
  - "[[Fase-4-Planes-y-Cuotas-Multi-Perfil]]"
  - "[[Catalogo-Contratos-Endpoints-REST]]"
  - "[[Catalogo-Eventos-AMQP-RabbitMQ]]"
  - "[[Especificacion-DDL-Bases-de-Datos]]"
  - "[[Guia-Crear-ms-payments-Spring-Boot]]"
  - "[[Seguridad-Zero-Trust-y-Anti-IDOR]]"
---

# ADR-016: Cobro de suscripciones en `ms-payments` (`ms-payment`), un servicio aparte con checkout alojado y webhook idempotente

> [!IMPORTANT] Aceptado por el Product Owner (2026-11-15)
> **Decidido el 2026-11-10 (Marcelo):** servicio aparte (`apps/symbiolink-ms-payment`, Gradle) en **Spring Boot 4 / Java 27**.
> **Aprobado el 2026-11-15 (Product Owner):** este ADR pasa a `status: accepted` para ejecutar el **Sprint 03** (`US-10`) con las reglas comerciales cerradas en la sección *Decisiones del Product Owner*.

> [!NOTE] Historial
> La versión del 2026-11-09 (PR #40) proponía poner el cobro **dentro de `ms-plan`** y dejaba `ms-payments` para más adelante. El 2026-11-10 se decidió lo contrario; esta versión recoge ese cambio y corrige lo que dejaba de ser cierto.

## Contexto
Los planes tienen precio (`PRO` $9.99, `ENTERPRISE` $29.99), pero hoy el cambio de plan **no cobra**: `POST /api/v1/plans/upgrade` cambia el plan al instante y la Fase 4 dejó la pasarela fuera de alcance de forma explícita ([[ADR-008-ms-plan-Cambio-de-Plan-con-Outbox-Transaccional-y-Relay]], [[Spec-ms-plan-Fase-4-Cambio-de-Plan]]). Cualquier cuenta puede subir a PRO gratis. Ningún otro ADR, fase ni historia del backlog trata el cobro.

`ms-plan` ya es dueño de la suscripción y su estado (`ACTIVE`, `PAST_DUE`, `CANCELED`, `EXPIRED` en `plan_core.subscriptions`), y ya sabe cambiar de plan con evento atómico en el outbox (ADR-008).

## Decisión
1. **`ms-payments` es un servicio aparte**, con su propia base (`symbiolink_payments_db`, DDL `07_symbiolink_payments_db.sql`) y su rol DML. Es dueño de los **pagos** y de los eventos de la pasarela; `ms-plan` sigue siendo dueño de la **suscripción**.
2. **Spring Boot 4 / Java 27, hexagonal**, como `ms-identity` y `ms-profile`: dinero en enteros, `State Pattern` para el estado del pago, `ArchUnit` que protege el dominio, outbox y relay ya probados en `ms-identity`.
3. **Checkout alojado por la pasarela** (por ejemplo Stripe Checkout, detrás de un puerto `PaymentGateway`). Ningún dato de tarjeta toca el web client, el gateway ni los servicios, lo que deja el proyecto fuera del alcance PCI.
4. **Flujo (propuesto):** el cliente pide pagar → `ms-payments` crea un pago `PENDING` y una sesión en la pasarela y devuelve su URL (por ejemplo `POST /api/v1/payments/checkout-sessions`) → el usuario paga → la pasarela llama al **webhook** → `ms-payments` marca `SUCCEEDED` y escribe `payment.succeeded` en su outbox → el relay lo publica → un **consumer nuevo en `ms-plan`**, con inbox idempotente, aplica el cambio de plan con la lógica de ADR-008.
5. **Webhook firmado interno + `mock-outcome` autenticado:** la ruta `/api/v1/payments/webhooks/*` queda fuera de las rutas públicas del gateway (alcanzable solo desde la red interna con verificación exacta de firma). Para simular el resultado desde el navegador en entornos locales/E2E (`payment.gateway.provider=mock`), se expone `POST /api/v1/payments/{paymentId}/mock-outcome` autenticado por `X-Account-Id` y protegido con anti-IDOR `(id, accountId)`.
6. **Idempotencia del webhook** por `(proveedor, id del evento)` en `payments_infra.webhook_events`, y de la creación del cobro por `(cuenta, clave de idempotencia)`. Una cuenta no puede tener dos pagos `PENDING` del mismo plan.
7. **`ms-plan` no necesita un estado nuevo** como `PENDING_PAYMENT`: el plan no cambia hasta que el pago esté confirmado. `PAST_DUE` ya existe en su DDL.
8. **El upgrade directo deja de estar disponible para clientes.** `POST /api/v1/plans/upgrade` pasa a ser una consecuencia del evento `payment.succeeded` y no una ruta pública. El downgrade sigue siendo decisión del usuario (con la cascada ya definida).

## Alternativas consideradas
| Alternativa | Estado |
| :--- | :--- |
| Cobro **dentro de `ms-plan`** (propuesta del 2026-11-09) | **Descartada por decisión de Marcelo.** Tenía un solo dueño del estado, pero mezclaba en el servicio de planes los secretos de la pasarela, el webhook público y un registro financiero que no debe borrarse. |
| `ms-payments` en Express con TypeScript | Descartada: para dinero y estados de pago pesa más el sistema de tipos estricto, ArchUnit y los patrones ya hechos en Java. |
| Dejar el upgrade sin cobro | Imposible con suscripciones de pago: cualquiera sube a PRO gratis. |
| Formulario de tarjeta propio | Trae a los servicios el alcance PCI y el riesgo de custodiar datos de pago. |

## Consecuencias
**Positivas**
- Frontera clara: los secretos de la pasarela, el webhook público y el registro de cobros quedan aislados de `ms-plan`, con un rol de base de datos más estricto (sin `DELETE` en pagos).
- Reutiliza patrones ya probados: outbox y relay (`ms-identity`), identidad por cabecera (`ms-profile`, ADR-013) e inbox idempotente (`ms-plan`).
- Sin datos de tarjeta en la plataforma.

**Costos y riesgos**
- **Consistencia eventual:** entre que el pago se confirma y el plan cambia hay un intervalo (evento + consumer). El usuario puede volver del checkout y ver todavía BASICO: la UI debe consultar `GET /api/v1/plans/me` con reintentos, igual que el onboarding con los `409 *_NOT_READY`. Si el evento se perdiera, el outbox con relay y el inbox idempotente lo reintentan; conviene un job de reconciliación de pagos `SUCCEEDED` sin plan aplicado.
- **Un servicio más que operar:** DDL y `PAYMENTS_DATABASE_URL`, imagen, servicio en el Compose, ruta en el gateway, colas en `definitions.json`, runner de E2E y SonarQube.
- `ms-plan` necesita un consumer nuevo y dejar de exponer el upgrade directo; cambia el contrato del upgrade y la UI del web client (botón "Pasar al Plan Pro" → redirección al checkout).
- El gateway necesita una ruta pública nueva para el webhook (verificación de firma, tamaño máximo del cuerpo y límite de peticiones).
- Hay que decidir pagos fallidos, reintentos, cancelaciones y reembolsos (`PAST_DUE`, periodo de gracia, cascada de downgrade).
- Los E2E necesitan una pasarela simulada o en modo de prueba detrás del puerto `PaymentGateway`.

## Decisiones del Product Owner (2026-11-15)
- **Pasarela y moneda:** pasarela simulada (`mock`) en `USD` para el MVP/Sprint 03 detrás del puerto `PaymentGateway` (sin datos de tarjeta en plataforma).
- **Planes y periodicidad en checkout:** tanto `PRO` (\$9.99) como `ENTERPRISE` (\$29.99) se contratan por **checkout directo (self-serve)**. Por el momento el flujo opera únicamente en modalidad **mensual (`MONTHLY`)**.
- **Periodo de gracia ante `PAST_DUE`:** **7 días** conservando derechos pagados para permitir reintento de cobro antes de degradar a `BASICO`. *(La expiración automática a los 7 días y el aviso en dashboard se planifican en Sprint 04 / `US-12`.)*
- **Cancelación voluntaria vs. solicitud de devolución (reembolso `REFUNDED`):**
  - **Cancelación de suscripción sin devolución:** el usuario cancela su suscripción para no renovar, no recibe reembolso económico y **mantiene sus beneficios pagados hasta el fin del período ya pagado**, pasando entonces a `BASICO` con cascada de downgrade. *(El soporte de cancelación diferida a fin de ciclo entra junto con `US-12` en Sprint 04.)*
  - **Solicitud de devolución / reembolso (`REFUNDED`):** si se solicita dentro de una ventana configurable de máximo **2 días** desde el pago, se devuelve el **100 %**; si ya superó los 2 días, se descuenta de forma **prorrateada** el tiempo transcurrido desde la fecha de pago hasta la fecha de solicitud y la cuenta regresa a `BASICO`. *(El flujo de reembolsos entra como historia dedicada `US-17` en el Product Backlog para Sprint 04.)*

## Decisiones del Product Owner (2026-11-20): ciclo de pago mensual
Tras revisar la lógica de cobro se cerraron estas reglas (rama `fix/payment-subscription-lifecycle`):

- **El período pagado es un mes calendario**, sea cual sea su largo: pagar el 15 de enero cubre hasta el 15 de febrero; pagar el 31 de enero, hasta el 28 (o 29) de febrero. Reemplaza los 30 días fijos (`BillingPeriod.monthly_from` en `ms-plan`).
- **El fin del período es la fecha de vencimiento.** Si llega sin un pago nuevo, la cuenta pasa a `PAST_DUE` con `past_due_since` igual al fin del período y conserva sus derechos. Lo marca el worker de expiración (`ExpireSubscriptionsUseCase`); no hace falta un `payment.failed`.
- **Pasados los 7 días de gracia sin pago, baja a `BASICO`** con la cascada de downgrade de siempre.
- **Un cobro fallido mientras el mes pagado sigue vigente no cambia nada:** la cuenta ya pagó ese mes. Un fallo posterior al vencimiento deja `PAST_DUE` desde el fin del período, no desde la fecha del fallo.
- **Renovar durante la gracia** es un checkout normal del mismo plan: el pago vuelve la cuenta a `ACTIVE` con un mes nuevo desde la fecha de pago. El banner `PAST_DUE` del dashboard ofrece el botón *Renovar*.
- **Un plan asignado por un administrador sigue la misma regla** (`POST` de asignación admin, `Subscription.assign_by_admin`): cubre un mes calendario desde la asignación y, si nadie lo paga, pasa a `PAST_DUE` al vencer y baja a `BASICO` tras los 7 días de gracia. No existe un plan asignado sin vencimiento (confirmado por el PO el 2026-11-20).
- **Un pago paga un solo mes.** Si su `payment.succeeded` vuelve a llegar (mismo `paymentId`, otro `eventId`), `ms-plan` lo ignora y no reinicia el período. `ms-payment` además emite cada `payment.succeeded`/`payment.failed` una sola vez: confirmar dos veces el mismo pago no escribe un segundo evento en el outbox.
- **Solo se vende `MONTHLY`.** `POST /api/v1/payments/checkout-sessions` responde `422 ERR_VALIDATION_422` a `ANNUAL`, que cobraba un año y entregaba un mes. `ANNUAL` se conserva en el dominio y el DDL solo por filas históricas.
- **La pasarela simulada se activa solo de forma explícita.** `payment.gateway.provider` ya no tiene valor por defecto: sin `PAYMENT_GATEWAY_PROVIDER` el servicio no arranca, y `mock-outcome` y el webhook simulado existen solo con `mock`. Antes se activaban por omisión y permitían confirmar pagos sin cobrar.

> [!WARNING] Pendientes conocidos
> - Un pago que llega tarde sobre un pago ya `EXPIRED`/`CANCELED` en la pasarela real no tiene camino de conciliación (no aplica al `mock`).
> - La clave de idempotencia del checkout se genera por clic en el web client; no protege contra dos pestañas.
> - No hay job de reconciliación de pagos `SUCCEEDED` sin plan aplicado (ver *Costos y riesgos*).
> - El reembolso no limita cuántas veces se puede repetir pagar → reembolsar.
> - El prorrateo del reembolso sigue usando 30 días (`Payment.BILLING_CYCLE_DAYS`), no el largo real del mes.
> - Una renovación anticipada del mismo plan con el mes aún vigente reinicia el período desde la fecha de pago (la UI no la ofrece).

---
[[MOC-SymbioLink]] · [[Guia-Crear-ms-payments-Spring-Boot]] · [[Fase-4-Planes-y-Cuotas-Multi-Perfil]] · [[Seguridad-Zero-Trust-y-Anti-IDOR]]
