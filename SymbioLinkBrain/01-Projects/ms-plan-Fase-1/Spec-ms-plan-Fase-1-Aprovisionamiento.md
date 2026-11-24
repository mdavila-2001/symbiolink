---
title: "Spec: Aprovisionamiento de Plan BASICO y Consulta de Plan en ms-plan (Fase 1)"
type: spec
status: accepted
tags:
  - project/sprint-01
  - project/fase-1
  - service/ms-plan
  - sdd/spec
aliases:
  - "Spec ms-plan Fase 1"
  - "Spec US-04 núcleo"
date: 2026-11-07
updated: 2026-11-07
owner: "Marcelo"
related:
  - "[[Sprint-01-identidad-planes-diseno-componentes]]"
  - "[[Fase-1-Registro-y-Alta-Identity]]"
  - "[[Plan-ms-plan-Fase-1-Aprovisionamiento]]"
  - "[[Tareas-ms-plan-Fase-1-Aprovisionamiento]]"
  - "[[ADR-007-ms-plan-Dominio-Inmutable-Strategy-e-Inbox-Idempotente]]"
  - "[[MOC-SymbioLink]]"
---

# 📄 Spec: Aprovisionamiento de Plan BASICO en `ms-plan` (Fase 1)

> [!NOTE]
> Artefacto **Spec-Driven Development**. Describe **qué** y **por qué**; el **cómo** vive en [[Plan-ms-plan-Fase-1-Aprovisionamiento]] y el desglose en [[Tareas-ms-plan-Fase-1-Aprovisionamiento]]. Corresponde a la **Tarea 1.4 (Marcelo)** del [[Sprint-01-identidad-planes-diseno-componentes]], que cubre el **núcleo** de `US-04` (el cierre completo, con upgrade/downgrade, queda para un segundo PR).

## 🎯 Objetivo
Que toda cuenta recién registrada reciba automáticamente una suscripción `BASICO` en `ms-plan`, sin duplicados aunque RabbitMQ reentregue el mensaje, y que el cliente autenticado pueda consultar su plan y sus derechos (`GET /api/v1/plans/me`), sabiendo distinguir "todavía no aprovisionado" de un error.

## 👤 Historias de usuario

### HU-PL1: Aprovisionamiento asíncrono e idempotente (P1)
**Como** sistema **quiero** consumir `identity.user.registered` desde `plan.user-registered.queue` **para** que cada cuenta nueva tenga una suscripción `BASICO` activa.

- **AC-PL1.1** *Given* un `UserRegisteredIntegrationEvent` válido (ver [[Catalogo-Eventos-AMQP-RabbitMQ]]) *When* el consumer lo procesa *Then* existe una fila en `plan_infra.inbox_events` con su `eventId` y otra en `plan_core.subscriptions` con `plan_definition_id = 11111111-1111-1111-1111-111111111111` (`BASICO`), `status = ACTIVE` y `current_period_end = NULL`, en la misma transacción, y el mensaje se confirma (`ack`).
- **AC-PL1.2** *Given* el mismo `eventId` entregado dos veces *When* se procesa la segunda *Then* no se crea nada nuevo y el mensaje se confirma (`ack`).
- **AC-PL1.3** *Given* dos eventos distintos de la misma `accountId` *When* se procesan *Then* queda una sola suscripción (`uk_subscriptions_account`) y ambos se confirman.
- **AC-PL1.4** *Given* un mensaje con JSON inválido, sin `eventId`, sin `payload.accountId` o con UUID inválidos *When* se procesa *Then* se rechaza con `nack(requeue=false)` y termina en `symbiolink.dead-letter.queue`.
- **AC-PL1.5** *Given* un error transitorio de base de datos *When* se procesa *Then* se reintenta (máx. 3 intentos con espera creciente) y, si sigue fallando, `nack(requeue=false)`; nunca un bucle infinito.
- **AC-PL1.6** *Given* que la fila `BASICO` de `plan_definitions` no existe *When* se procesa *Then* se rechaza sin reencolar y la transacción se revierte (el `eventId` no queda registrado).

### HU-PL2: Consultar mi plan (P1)
**Como** usuario autenticado **quiero** `GET /api/v1/plans/me` **para** ver mi plan y mis derechos vigentes.

- **AC-PL2.1** *Given* una cuenta con suscripción `BASICO` y `X-Account-Id` válida *When* consulta *Then* `200 OK` con `{ subscriptionId, accountId, tier, name, status, price, currency, currentPeriodStart, currentPeriodEnd, entitlements{ maxProfiles, maxActiveLinks, premiumTemplates, removeBranding, scheduledLinks, advancedAnalytics } }`; para `BASICO`: `maxProfiles = 1`, `maxActiveLinks = 5` y todas las banderas en `false`.
- **AC-PL2.2** *Given* un plan con enlaces ilimitados (`PRO`, `ENTERPRISE`) *When* consulta *Then* `maxActiveLinks = -1` (mismo mapeo que `EntitlementsChangedIntegrationEvent`).
- **AC-PL2.3** *Given* un periodo sin fin *When* consulta *Then* `currentPeriodEnd` es `null`.
- **AC-PL2.4** *Given* una cuenta cuyo evento aún no fue consumido *When* consulta *Then* `409` RFC 9457 con `code = ERR_SUBSCRIPTION_NOT_READY_409` y cabecera `Retry-After: 5`.

### HU-PL3: Identidad confiable desde el Gateway (habilitador)
**Como** `ms-plan` **quiero** obtener la cuenta desde `X-Account-Id` **para** no aceptar nunca un `accountId` por query o body.

- **AC-PL3.1** *Given* una petición sin `X-Account-Id` o con un valor que no es UUID *When* llega a `/api/v1/plans/me` *Then* `401` RFC 9457 `ERR_UNAUTHENTICATED_401`, sin tocar la base de datos.
- **AC-PL3.2** *Given* `GET /health` *When* llega sin cabeceras *Then* `200 {"status":"UP","service":"ms-plan"}` sin consultar la base de datos (probe de liveness).
- **AC-PL3.3** *Given* una ruta inexistente *When* se consulta con `DEBUG=False` *Then* `404` `application/problem+json` (`ERR_NOT_FOUND_404`).

## 📏 Requisitos no funcionales
- Cuatro capas ([[03-python-django-clean]], [[08-framework-cli-scaffolding]]): `domain/` y `application/` sin `django`, `pika`, `psycopg` ni `rest_framework`, garantizado por un test AST de arquitectura.
- `mypy --strict` con 0 errores y 0 `type: ignore`; funciones ≤ 20 líneas, ≤ 3 parámetros, complejidad ≤ 8, sin `None` entre capas, sin flags booleanos ([[00-constitucion-arquitecto]]).
- Errores siempre `application/problem+json` (RFC 9457) con `type`, `title`, `status`, `detail`, `instance`, `code`, `timestamp` y `traceId`.
- Runtime con el rol `plan_app_user` (solo DML, [[ADR-003-Rol-DML-de-Aplicacion-y-Nomenclatura-BD]]): `ms-plan` no crea ni altera tablas ni topología AMQP.
- Sin PII en logs (nunca el correo del evento).

## 🚫 Fuera de alcance (segundo PR de US-04)
- `POST /api/v1/plans/upgrade` y `POST /api/v1/plans/downgrade`.
- Escritura en `plan_infra.outbox_messages` y relay AMQP de `EntitlementsChangedIntegrationEvent`.
- Django Admin: necesita tablas de `contrib` (`auth_*`, `django_session`) que el DDL no define, y el rol de runtime no puede crearlas ([[ADR-003-Rol-DML-de-Aplicacion-y-Nomenclatura-BD]]).
- Validación de `ROLE_ADMIN` en `/api/v1/admin/plans/**` y verificación criptográfica del JWT (la hace el Gateway).

## ❓ Aclaraciones resueltas (2026-11-07)
| Pregunta | Decisión del Product Owner |
| :--- | :--- |
| Alcance de la rama | Solo el núcleo de la Tarea 1.4; upgrade/downgrade y outbox en un segundo PR. |
| Django Admin | Diferido: inviable con el rol DML-only y el DDL actual. |
| Planes del dominio | `BASICO`, `PRO` y `ENTERPRISE` en código; la semilla de `ENTERPRISE` llega con la rama de `ms-profile` (acuerdo del PO del 2026-11-06). |
| Python | 3.14.8 (la máquina no tiene 3.12); desviación de la Regla 03 registrada en el ADR. |
| Tests de integración | Contenedor `postgres:16` con el DDL oficial; sin Docker se omiten con motivo. |

## 🔗 Navegación
- [[Plan-ms-plan-Fase-1-Aprovisionamiento]] · [[Tareas-ms-plan-Fase-1-Aprovisionamiento]] · [[ADR-007-ms-plan-Dominio-Inmutable-Strategy-e-Inbox-Idempotente]] · [[Sprint-01-identidad-planes-diseno-componentes]] · [[Fase-1-Registro-y-Alta-Identity]] · [[Catalogo-Contratos-Endpoints-REST]] · [[MOC-SymbioLink]]
