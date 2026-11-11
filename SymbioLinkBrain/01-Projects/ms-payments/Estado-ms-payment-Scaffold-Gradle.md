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
- DDL: `billing_period` añadido a `payments` en `07_symbiolink_payments_db.sql` (idempotente).

## Pendiente
- Relay del outbox a RabbitMQ + topología AMQP + consumidor en `ms-plan`.
- Servicio en `docker-compose`, ruta en el gateway y ruta pública del webhook.
- Página `/dashboard/payments/mock-checkout` en el web-client.
- Paso en el runner E2E del Sprint 02.
- La firma del webhook mock acepta el secreto o el prefijo `mock_sig_*` (débil por diseño; no exponer fuera de local).

## Probar en local
```bash
# Postgres desechable con el DDL v1 aplicado (rol DML payments_app_user)
# Tests (37, con -Werror y JaCoCo):
cd apps/symbiolink-ms-payment && ./gradlew clean test
```
Los tests de integración se saltan solos si no hay Postgres en `localhost:5432` (`@RequiresLocalPostgres`).

---
[[MOC-SymbioLink]]
