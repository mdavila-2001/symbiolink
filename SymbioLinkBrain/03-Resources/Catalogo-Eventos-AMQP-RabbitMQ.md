---
title: "Topología y Catálogo de Eventos AMQP: RabbitMQ"
type: spec
status: permanent
tags:
  - architecture/eda
  - messaging/rabbitmq
  - integration/events
aliases:
  - "AMQP Events Catalog"
  - "RabbitMQ Topology"
date: 2026-10-16
updated: 2026-11-20
related:
  - "[[MOC-SymbioLink]]"
  - "[[Mensajeria-Event-Driven-RabbitMQ]]"
  - "[[Catalogo-Contratos-Endpoints-REST]]"
  - "[[ADR-017-Revocacion-de-Sesiones-por-Cuenta-en-Redis]]"
---

# 🐇 Topología y Catálogo de Eventos AMQP (RabbitMQ)

Este documento especifica la infraestructura declarativa de mensajería asíncrona (Event-Driven Architecture) entre los microservicios de **SymbioLink**.

> [!IMPORTANT]
> **Políticas de Resiliencia en RabbitMQ:**
> 1. **VHost:** `/symbiolink`
> 2. **Exchange Principal:** `symbiolink.events.topic` (Tipo `topic`, `durable: true`).
> 3. **Dead-Letter Exchange:** `symbiolink.events.dlx` (Tipo `fanout`, `durable: true`) hacia la cola `symbiolink.dead-letter.queue`.
> 4. Las colas de consumo deben declarar `x-dead-letter-exchange: symbiolink.events.dlx`. La cola `symbiolink.dead-letter.queue` (enlazada al fanout `symbiolink.events.dlx` con routing key vacía) NO lo declara para evitar un ciclo de dead-letter. Ver [[ADR-002-Topologia-AMQP-Declarativa-y-Usuarios-Dev]].
> 5. **Idempotencia Obligatoria:** Todo consumidor valida el identificador de evento en su tabla local `*_infra.inbox_events`.

---

## 📬 Matriz de Colas, Bindings y Enrutamiento

| Nombre de Cola | Microservicio Consumidor | Routing Key (Binding) | Evento de Integración |
| :--- | :--- | :--- | :--- |
| `plan.user-registered.queue` | `ms-plan` | `identity.user.registered` | `UserRegisteredIntegrationEvent` (Crea suscripción BÁSICO) |
| `plan.payment-result.queue` | `ms-plan` (`run_payment_result_consumer`) | `payment.succeeded`<br>`payment.failed`<br>`payment.refunded` | `PaymentResultIntegrationEvent` (`succeeded` → pasa al plan pagado y reactiva; `failed` → `PAST_DUE`; `refunded` → regresa a `BASICO` y emite `plan.entitlements.changed`; publicado por `ms-payment` desde su outbox; ver [[ADR-016-ms-payments-Servicio-Aparte-Checkout-Alojado-y-Webhook]]) |
| `profile.user-registered.queue` | `ms-profile` | `identity.user.registered` | `UserRegisteredIntegrationEvent` (Inicializa cuotas) |
| `profile.user-moderation.queue` | `ms-profile` | `identity.user.suspended`<br>`identity.user.reactivated` | `UserSuspendedIntegrationEvent`<br>`UserReactivatedIntegrationEvent` |
| `profile.entitlements-changed.queue` | `ms-profile` | `plan.entitlements.changed` | `EntitlementsChangedIntegrationEvent` (Upgrade/Downgrade) |
| `profile.template-policy.queue` | `ms-profile` | `template.policy.changed`<br>`template.deactivated` | `TemplatePolicyChangedIntegrationEvent` (T-05.2: proyecta `{ isPremium, active, version }` en `profile_core.template_policies` ignorando versiones obsoletas vía `SyncTemplatePolicyUseCase`)<br>`TemplateDeactivatedIntegrationEvent` (marca `active = false` en `template_policies` y resetea perfiles a `"minimal"` vía `ResetDeactivatedTemplateUseCase`) |
| `analytics.profile-mapping.queue` | `ms-analytics` | `profile.created` | `ProfileCreatedIntegrationEvent` (Mapeo 1:N cuenta-perfil) |
| `analytics.visits.queue` | `ms-analytics` | `analytics.profile.visited` | `ProfileVisitedIntegrationEvent` (Ingesta asíncrona `POST /api/v1/analytics/visits` → RabbitMQ → consumidor idempotente en `ms-analytics`, `DT-01`) |
| `analytics.clicks.queue` | `ms-analytics` | `analytics.link.clicked` | `LinkClickedIntegrationEvent` (Disparado por `/go/:linkId`; lleva `targetType` `LINK` o `SOCIAL`, y sin él cuenta como `LINK`, ver [[ADR-018-Plan-ULTRA-Disenos-Propios-Catalogo-de-Fuentes-y-Bloqueo-de-Tarjetas]]) |
| `analytics.plan-entitlements.queue` | `ms-analytics` | `plan.entitlements.changed` | `EntitlementsChangedIntegrationEvent` (Proyecta `advancedAnalytics` en `analytics_cqrs.account_entitlements`, `T-05.S2`) |

> [!SUCCESS] Verificado en vivo (2026-11-17)
> Todas las colas del walking skeleton y Sprint 04 (`plan.user-registered.queue`, `plan.payment-result.queue`, `profile.user-registered.queue`, `profile.user-moderation.queue`, `profile.entitlements-changed.queue`, `profile.template-policy.queue`) cuentan con consumidores activos, quedan en `0` mensajes listos/sin confirmar tras la corrida E2E completa y `symbiolink.dead-letter.queue` permanece en `0`. Ver [[Sprint-04-ciclo-de-vida-de-suscripcion-y-administracion]].

---

## 📨 Esquemas de Carga Útil (Event Payloads)

### 1. `UserRegisteredIntegrationEvent`
```json
{
  "eventId": "a7b3c4d5-e6f7-48a9-bc01-123456789abc",
  "eventType": "identity.user.registered",
  "aggregateId": "550e8400-e29b-41d4-a716-446655440000",
  "occurredAt": "2026-10-16T04:15:00Z",
  "payload": {
    "accountId": "550e8400-e29b-41d4-a716-446655440000",
    "email": "developer@symbiolink.io",
    "role": "ROLE_USER"
  }
}
```

### 2. `EntitlementsChangedIntegrationEvent`
```json
{
  "eventId": "b8c4d5e6-f7a8-49b0-cd12-234567890bcd",
  "eventType": "plan.entitlements.changed",
  "aggregateId": "550e8400-e29b-41d4-a716-446655440000",
  "occurredAt": "2026-10-16T04:20:00Z",
  "payload": {
    "accountId": "550e8400-e29b-41d4-a716-446655440000",
    "tier": "PRO",
    "maxProfiles": 10,
    "maxActiveLinks": -1,
    "premiumTemplates": true,
    "removeBranding": true,
    "scheduledLinks": true,
    "advancedAnalytics": true,
    "maxCustomTemplates": 1,
    "version": 2
  }
}
```
`tier` es `BASICO`, `PRO` o `ULTRA`. `maxCustomTemplates` (0 / 1 / 5 según el plan, `-1` ilimitado) es la cuota de diseños propios ([[ADR-018-Plan-ULTRA-Disenos-Propios-Catalogo-de-Fuentes-y-Bloqueo-de-Tarjetas]]); si un evento antiguo no lo trae, `ms-profile` usa el valor por defecto del tier y no `0`.

### 3. `TemplateDeactivatedIntegrationEvent`
```json
{
  "eventId": "c9d5e6f7-a8b9-40c1-de23-345678901cde",
  "eventType": "template.deactivated",
  "aggregateId": "neon-cyberpunk",
  "occurredAt": "2026-10-16T04:25:00Z",
  "payload": {
    "templateId": "neon-cyberpunk",
    "fallbackThemeId": "minimal",
    "version": 3
  }
}
```
`version` (añadido el 2026-11-18) es la versión del template **después** de desactivarlo y se compara con la de `template.policy.changed`: `ms-profile` aplica la desactivación solo si su versión no es anterior a la guardada, así un `template.policy.changed` atrasado no puede reactivarla y una desactivación atrasada no resetea perfiles de un template ya re-publicado. Los eventos antiguos sin `version` se tratan como antes (suben la versión local en uno).

---

### 4. `PaymentResultIntegrationEvent` (propuesto, ADR-016)
Publicado por `ms-payment` con publisher confirms y `mandatory`: si ninguna cola está ligada a la routing key, el relay no lo da por publicado y la fila queda pendiente.
```json
{
  "eventId": "0f1c2d3e-4a5b-4c6d-8e7f-90a1b2c3d4e5",
  "eventType": "payment.succeeded",
  "paymentId": "94779f12-de8c-4010-9c36-aaea6d566132",
  "accountId": "7a1f2c3d-0000-4000-8000-00000000abcd",
  "planCode": "ULTRA",
  "billingPeriod": "MONTHLY",
  "amountMinor": 2999,
  "currency": "USD",
  "status": "SUCCEEDED",
  "occurredAt": "2026-11-16T20:15:00Z"
}
```
`eventType` también puede ser `payment.failed` o `payment.refunded`. `ms-plan` deduplica por `eventId` en su inbox (el relay es *at-least-once*). `ms-payment` escribe `payment.succeeded` y `payment.failed` **una sola vez por pago**, en la transición desde `PENDING`: una confirmación repetida no genera otro evento (ADR-016, decisiones del 2026-11-20). `billingPeriod` es siempre `MONTHLY`.

```json
{
  "eventId": "1a2b3c4d-5e6f-47a8-9b0c-112233445566",
  "eventType": "payment.refunded",
  "paymentId": "94779f12-de8c-4010-9c36-aaea6d566132",
  "accountId": "7a1f2c3d-0000-4000-8000-00000000abcd",
  "planCode": "PRO",
  "billingPeriod": "MONTHLY",
  "amountMinor": 999,
  "refundedAmountMinor": 666,
  "currency": "USD",
  "status": "REFUNDED",
  "occurredAt": "2026-11-16T20:20:00Z"
}
```

**Efecto en `ms-plan`**:
- `payment.succeeded`: si el plan actual es otro, aplica el cambio con `ChangePlanUseCase` (emite `plan.entitlements.changed`) y fija el período en **un mes calendario** desde la fecha de pago (`current_period_end`); si la suscripción estaba `PAST_DUE`, vuelve a `ACTIVE` y limpia `past_due_since`. Un `payment.succeeded` del pago ya aplicado (mismo `paymentId`) se ignora: no reinicia el período. `BASICO→PRO`, `BASICO/PRO→ENTERPRISE`; cualquier otro salto va a la dead-letter.
- `payment.failed`: mientras el mes pagado sigue vigente **no cambia nada** (la cuenta ya pagó ese mes). Si el mes ya terminó, una suscripción `ACTIVE` de plan **pagado** pasa a `PAST_DUE` con `past_due_since` = fin del período y **conserva sus derechos** durante la gracia de 7 días. Una cuenta `BASICO` gratuita no se marca: no debe nada. `CANCELED`/`EXPIRED`/`PAST_DUE` no se empeoran.
- **Sin evento:** al llegar el fin del mes pagado sin un pago nuevo, el worker de expiración de `ms-plan` deja la suscripción `PAST_DUE` desde esa fecha, y a los 7 días la baja a `BASICO` (`plan.entitlements.changed`).
- `payment.refunded` (Sprint 04, `US-17`): si la cuenta está en un plan de pago (`PRO` o `ULTRA`), `ms-plan` baja la suscripción a `BASICO` mediante `ChangePlanUseCase` (que escribe `plan.entitlements.changed` en el Outbox y dispara la cascada en `ms-profile`). Si la cuenta ya estaba en `BASICO` (p. ej. por vencimiento previo), es no-op idempotente y confirma el mensaje.

---

### 5. `UserSuspendedIntegrationEvent` y `UserReactivatedIntegrationEvent` (`US-16`, [[ADR-017-Revocacion-de-Sesiones-por-Cuenta-en-Redis]])
Publicados por `ms-identity` desde `identity_infra.outbox_messages` hacia `profile.user-moderation.queue`. `ms-profile` deduplica por `eventId` en `profile_infra.inbox_events`.
```json
{
  "eventId": "d1e2f3a4-b5c6-47d8-9e0f-1234567890ab",
  "eventType": "identity.user.suspended",
  "aggregateId": "550e8400-e29b-41d4-a716-446655440000",
  "occurredAt": "2026-11-16T18:00:00Z",
  "payload": {
    "accountId": "550e8400-e29b-41d4-a716-446655440000",
    "reason": "ADMIN_MODERATION"
  }
}
```
*(Para `identity.user.reactivated`, la estructura del sobre es idéntica con `"eventType": "identity.user.reactivated"`).*

---

### 6. `TemplatePolicyChangedIntegrationEvent` (`US-15b`, `T-05.2`)
Publicado por `ms-template` desde `template_outbox` al publicar/cambiar un template y consumido en `profile.template-policy.queue` por `ms-profile` con orden causal por `version` e inbox idempotente (`profile_infra.inbox_events`).
```json
{
  "eventId": "e4f5a6b7-c8d9-40e1-9f2a-345678901234",
  "eventType": "template.policy.changed",
  "aggregateId": "creator",
  "occurredAt": "2026-11-17T14:00:00Z",
  "payload": {
    "templateId": "creator",
    "isPremium": true,
    "active": true,
    "version": 2
  }
}
```

---

## 🔄 Flujo Reactivo de Downgrade y Moderación

```mermaid
sequenceDiagram
    autonumber
    participant Admin as Panel Admin
    participant Identity as MS Identity
    participant Rabbit as Broker RabbitMQ
    participant Profile as MS Profile
    participant DB as NeonDB (profile_db)

    Admin->>Identity: PATCH /admin/users/:id/suspend
    Identity->>Identity: Marca status = SUSPENDED
    Identity->>Rabbit: Publica identity.user.suspended (Outbox Relay)
    Rabbit->>Profile: Entrega en profile.user-moderation.queue
    Profile->>DB: Verifica Inbox (evita duplicados)
    Profile->>DB: UPDATE profiles SET status = 'SUSPENDED' WHERE account_id = :id
    Profile->>DB: Persiste ProfileSuspendedEvent en Outbox
```

---

## 🔗 Referencias Cruzadas
- [[MOC-SymbioLink]]
- [[Mensajeria-Event-Driven-RabbitMQ]]
- [[Catalogo-Contratos-Endpoints-REST]]
- [[Fase-0-Infraestructura-Zero-Trust]]
