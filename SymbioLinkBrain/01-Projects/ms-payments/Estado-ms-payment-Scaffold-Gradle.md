---
title: Estado del scaffold ms-payment (Gradle) y cómo probarlo en local
type: project-status
status: in-progress
tags: [ms-payment, spring-boot, gradle, testing]
related: ["[[ADR-016-ms-payments-Servicio-Aparte-Checkout-Alojado-y-Webhook]]", "[[Guia-Crear-ms-payments-Spring-Boot]]"]
---

# Estado del scaffold `ms-payment`

> [!NOTE]
> El scaffold real vive en `apps/symbiolink-ms-payment` y usa **Gradle** (no Maven como `ms-identity`/`ms-profile`, que es lo que asume [[Guia-Crear-ms-payments-Spring-Boot]]). Nombre de la carpeta: `ms-payment` (singular); el ADR dice `ms-payments`.

## Qué hay ya
- `POST /api/v1/payments/checkout-sessions` (idempotente por `idempotencyKey`, un solo checkout `PENDING` por cuenta y plan).
- `GET /api/v1/payments/{id}` (anti-IDOR: `(id, accountId)`).
- `POST /api/v1/payments/webhooks/mock` (firma `X-Payment-Signature`, eventos idempotentes).
- Expiración de pagos `PENDING` por TTL (`payment.pending-ttl.minutes`, 30 por defecto) con scheduler.
- Outbox transaccional (`payment.succeeded`) en `payments_infra.outbox_messages`.
- Relay del outbox a RabbitMQ (`payment.succeeded` / `payment.failed`, confirms + `mandatory`, `SKIP LOCKED`), con la cola `plan.payment-result.queue` declarada en `infra/rabbitmq/definitions.json` y documentada en [[Catalogo-Eventos-AMQP-RabbitMQ]]. Verificado en vivo contra RabbitMQ 3.13.
- Consumidor en `ms-plan` (`python manage.py run_payment_result_consumer`, servicio `ms-plan-payment-consumer` del compose): `payment.succeeded` → plan pagado (`PRO` / `ENTERPRISE`) y `ACTIVE`; `payment.failed` → `PAST_DUE` si el plan es pagado. Inbox idempotente y dead-letter. Ver [[Catalogo-Eventos-AMQP-RabbitMQ]].
- Upgrade directo `POST /api/v1/plans/upgrade` deshabilitado (`403 ERR_DIRECT_UPGRADE_DISABLED_403`, ADR-016 §8).
- DDL: `billing_period` añadido a `payments` en `07_symbiolink_payments_db.sql` (idempotente).

## Pendiente
- Expiración automática tras periodo de gracia de **7 días** en `PAST_DUE` y aviso en dashboard (`US-12`, Sprint 04).
- Servicio en `docker-compose`, ruta en el gateway, `mock-outcome`, página `/dashboard/payments/mock-checkout` y runner E2E (Sprint 03).

## Probar en local
```bash
# Postgres desechable con el DDL v1 aplicado (rol DML payments_app_user)
# Tests (44, con -Werror y JaCoCo):
cd apps/symbiolink-ms-payment && ./gradlew clean test
```
Los tests de integración se saltan solos si no hay Postgres en `localhost:5432` (`@RequiresLocalPostgres`).

---
[[MOC-SymbioLink]]

> [!WARNING] Evento sin cola
> Si se escribe en el outbox un `event_type` sin binding, el relay no lo da por publicado y **detiene el lote** (orden estricto). Todo evento nuevo necesita su binding en `definitions.json` en el mismo cambio.
