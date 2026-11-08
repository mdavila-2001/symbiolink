---
title: "Spec y Tareas: Cambio de Plan con Outbox transaccional y Relay en ms-plan (Fase 4)"
type: spec
status: accepted
tags:
  - project/sprint-01
  - project/fase-4
  - service/ms-plan
  - sdd/spec
aliases:
  - "Spec ms-plan Fase 4"
  - "Cambio de plan ms-plan"
date: 2026-11-07
updated: 2026-11-07
owner: "Marcelo"
branch: "feat/ms-plan-fase-4-cambio-de-plan"
related:
  - "[[Fase-4-Planes-y-Cuotas-Multi-Perfil]]"
  - "[[Spec-ms-plan-Fase-1-Aprovisionamiento]]"
  - "[[ADR-007-ms-plan-Dominio-Inmutable-Strategy-e-Inbox-Idempotente]]"
  - "[[ADR-008-ms-plan-Cambio-de-Plan-con-Outbox-Transaccional-y-Relay]]"
  - "[[Catalogo-Eventos-AMQP-RabbitMQ]]"
  - "[[Sprint-01-identidad-planes-diseno-componentes]]"
  - "[[MOC-SymbioLink]]"
---

# 📄 Spec y Tareas: Cambio de Plan en `ms-plan` (Fase 4)

> [!NOTE]
> Completa `US-04` sobre el núcleo de la [[Spec-ms-plan-Fase-1-Aprovisionamiento|Fase 1]]. Decisiones y consecuencias en [[ADR-008-ms-plan-Cambio-de-Plan-con-Outbox-Transaccional-y-Relay]].

## 🎯 Objetivo
Que una cuenta pueda subir a `PRO` o volver a `BASICO`, y que `ms-profile` se entere de sus nuevos derechos de forma fiable: el cambio de plan y el evento `EntitlementsChangedIntegrationEvent` se guardan en **una sola transacción** (Transactional Outbox) y un relay los publica en RabbitMQ.

## 👤 Historias de usuario

### HU-PL4: Subir de plan (P1)
**Como** usuario autenticado **quiero** `POST /api/v1/plans/upgrade` **para** pasar a `PRO` (`UpgradeToPro`).
- **AC-PL4.1** *Given* una cuenta `BASICO` *When* hace `POST /api/v1/plans/upgrade` *Then* `200 OK` con el plan `PRO` (mismo cuerpo que `GET /plans/me`) y existe exactamente un evento `plan.entitlements.changed` pendiente en `plan_infra.outbox_messages`.
- **AC-PL4.2** *Given* una cuenta que ya es `PRO` o `ENTERPRISE` *When* pide `upgrade` *Then* `409` `ERR_INVALID_PLAN_TRANSITION_409` y no se registra ningún evento.
- **AC-PL4.3** *Given* una cuenta sin suscripción *When* pide `upgrade` *Then* `409` `ERR_SUBSCRIPTION_NOT_READY_409` con `Retry-After: 5`.

### HU-PL5: Bajar de plan (P1)
**Como** usuario autenticado **quiero** `POST /api/v1/plans/downgrade` **para** volver a `BASICO` (`DowngradeToBasic`).
- **AC-PL5.1** *Given* una cuenta `PRO` o `ENTERPRISE` *When* hace `downgrade` *Then* `200 OK` con el plan `BASICO` y un evento con `tier = BASICO`, `maxProfiles = 1` y `maxActiveLinks = 5`.
- **AC-PL5.2** *Given* una cuenta `BASICO` *When* pide `downgrade` *Then* `409` `ERR_INVALID_PLAN_TRANSITION_409`.

### HU-PL6: Evento fiable y versionado (P1)
**Como** `ms-profile` **quiero** recibir cada cambio de derechos, en orden y sin perderlo **para** aplicar la cascada de downgrade.
- **AC-PL6.1** *Given* un cambio de plan *When* falla el registro del evento *Then* el plan **no** cambia (rollback conjunto).
- **AC-PL6.2** *Given* cambios sucesivos de una cuenta *When* se registran *Then* `payload.version` vale 1, 2, 3… (monótono por cuenta, incluso con peticiones concurrentes: la fila de la suscripción queda bloqueada hasta el commit).
- **AC-PL6.3** *Given* eventos pendientes *When* corre el relay *Then* se publican por orden en `symbiolink.events.topic` con routing key `plan.entitlements.changed`, con confirmación del broker, `mandatory` y `delivery_mode = 2`, y se marcan con `published_at`.
- **AC-PL6.4** *Given* el broker caído, el exchange inexistente o una routing key sin binding *When* corre el relay *Then* el evento sigue pendiente, `attempts` aumenta y el relay se detiene para no adelantar a eventos posteriores.
- **AC-PL6.5** *Given* varios relays en paralelo *When* leen el outbox *Then* `FOR UPDATE SKIP LOCKED` impide que dos publiquen el mismo evento.

## 📏 Requisitos no funcionales
- Misma arquitectura de cuatro capas y mismas reglas que la [[Plan-ms-plan-Fase-1-Aprovisionamiento|Fase 1]]; `domain/` y `application/` siguen libres de `django` y `pika`.
- Sobre del evento idéntico al de [[Catalogo-Eventos-AMQP-RabbitMQ]]; `maxActiveLinks = -1` para ilimitado.
- Anti-IDOR: la cuenta sale **solo** de `X-Account-Id`; el cuerpo de la petición se ignora; la actualización va por la tupla `(id, account_id)`.
- Entrega **al menos una vez**: un fallo entre la confirmación del broker y el commit puede reenviar; los consumidores ya son idempotentes por `eventId`.

## 🚫 Fuera de alcance
- **Django Admin**: sigue inviable con el rol DML-only y el DDL actual (necesita `auth_*` y `django_session`). Pendiente de decisión del PO.
- `PATCH /api/v1/admin/plans/:tier/limits` y control de `ROLE_ADMIN`.
- Pasarela de pago real: el cambio de plan no cobra.
- Subir directamente a `ENTERPRISE` (no hay endpoint en el catálogo REST).

## ✅ Tareas y evidencia
- [x] **Dominio:** `PlanTransition` (`UPGRADE_TO_PRO`, `DOWNGRADE_TO_BASICO`), `Subscription.change_plan`, `OutboxMessage` y puertos `OutboxRepository` / `EventPublisher`.
- [x] **Aplicación:** `ChangePlanUseCase` (bloqueo + cambio + evento en una transacción), `RelayOutboxUseCase` y el constructor del evento `EntitlementsChanged`.
- [x] **Infraestructura:** `DjangoOutboxRepository` (`SKIP LOCKED`), `replace_plan` por `(id, account_id)`, `AmqpEventPublisher` (confirmaciones + `mandatory`) y `OutboxRelayWorker` (`manage.py run_outbox_relay`).
- [x] **API:** `POST /api/v1/plans/upgrade` y `POST /api/v1/plans/downgrade`.
- [x] **Pruebas:** **158 tests** en verde: 124 unitarios y 34 de integración. De estos, 6 usan un **RabbitMQ real** (`rabbitmq:3.13-management-alpine`) con la topología cargada desde `infra/rabbitmq/definitions.json`, y el resto un Postgres 16 con el DDL oficial.
- [x] **Calidad:** `mypy --strict` 0 errores en 128 archivos; sin `type: ignore` ni `noqa`; complejidad cognitiva máxima 5.
- [x] **SonarQube local** (`sonarqube:community`): Fiabilidad A, Seguridad A, Mantenibilidad A; 0 bugs, 0 vulnerabilidades, 0 code smells, 0 hotspots, 0 % de duplicación, 95,6 % de cobertura; Quality Gate aprobada.
- [x] **Docker:** `Dockerfile` de dos etapas (usuario no-root, solo dependencias de ejecución) y tres servicios en el compose (`ms-plan`, `ms-plan-consumer`, `ms-plan-relay`); flujo completo verificado con el stack real. Ver [[ADR-009-ms-plan-Imagen-Docker-y-Servicios-en-Compose]].
- [ ] Revisión de Mario o Serres.
- [ ] Decisión del PO sobre Django Admin.

## 🔗 Navegación
- [[ADR-008-ms-plan-Cambio-de-Plan-con-Outbox-Transaccional-y-Relay]] · [[Spec-ms-plan-Fase-1-Aprovisionamiento]] · [[Fase-4-Planes-y-Cuotas-Multi-Perfil]] · [[Catalogo-Contratos-Endpoints-REST]] · [[Sprint-01-identidad-planes-diseno-componentes]] · [[MOC-SymbioLink]]
