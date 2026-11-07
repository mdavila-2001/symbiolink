---
title: "ADR-007: ms-plan con dominio inmutable, Strategy como autoridad de derechos e inbox idempotente"
type: adr
status: accepted
tags:
  - architecture/clean-architecture
  - service/ms-plan
  - messaging/idempotency
  - testing/integration
aliases:
  - "ADR-007"
date: 2026-11-07
updated: 2026-11-07
related:
  - "[[MOC-SymbioLink]]"
  - "[[ADR-002-Topologia-AMQP-Declarativa-y-Usuarios-Dev]]"
  - "[[ADR-003-Rol-DML-de-Aplicacion-y-Nomenclatura-BD]]"
  - "[[Especificacion-DDL-Bases-de-Datos]]"
  - "[[Spec-ms-plan-Fase-1-Aprovisionamiento]]"
  - "[[Plan-ms-plan-Fase-1-Aprovisionamiento]]"
  - "[[Tareas-ms-plan-Fase-1-Aprovisionamiento]]"
---

# ADR-007: Dominio inmutable, Strategy como autoridad de derechos e inbox idempotente en `ms-plan`

> [!IMPORTANT]
> Los **derechos de un plan** (perfiles, enlaces, banderas) los define la `PlanEntitlementStrategy` del tier, no las filas de `plan_features`. La base solo manda en id, nombre y precio. Un test de integración compara la semilla con cada estrategia para detectar deriva.

## Contexto
`apps/symbiolink-ms-plan` era un `startproject` sin capas, con SQLite, `contrib.admin` y una `SECRET_KEY` fija commiteada. La Tarea 1.4 exige aprovisionamiento idempotente de `BASICO`, Strategy Pattern y `GET /api/v1/plans/me`. Restricciones reales: el rol `plan_app_user` es solo DML ([[ADR-003-Rol-DML-de-Aplicacion-y-Nomenclatura-BD]]), la cola y el DLX ya los declara la infraestructura ([[ADR-002-Topologia-AMQP-Declarativa-y-Usuarios-Dev]]), `pika 1.4.4` no trae tipos y la máquina de desarrollo solo tiene Python 3.14.

## Decisión
1. **Cuatro capas** (`domain`, `application`, `infrastructure`, `interfaces/api`) con puertos `abc.ABC`. `domain/` y `application/` no importan `django`, `pika`, `psycopg` ni `rest_framework`; un test AST lo hace cumplir.
2. **Strategy como autoridad de derechos.** `BasicPlanStrategy`, `ProPlanStrategy` y `EnterprisePlanStrategy` se resuelven por diccionario (`PlanStrategyRegistry`), sin `if/elif`. `ENTERPRISE` existe en código antes de que su semilla llegue a la base.
3. **Special Case en lugar de `None`:** `QuotaLimit.unlimited_quota()` (`NULL` en `plan_features`), `NO_PERIOD_END` (`NULL` en `current_period_end`) y `MissingSubscription`. El único `None` del servicio es el JSON `null` de `currentPeriodEnd`, en el serializer.
4. **Un `-1` en el contrato para "ilimitado"**, igual que `EntitlementsChangedIntegrationEvent`. La traducción vive solo en el read model.
5. **Inbox idempotente en una transacción:** `INSERT … ON CONFLICT (event_id) DO NOTHING` y `INSERT … ON CONFLICT (account_id) DO NOTHING`. Un duplicado se confirma (`ack`); un mensaje corrupto, un error de dominio o los reintentos agotados hacen `nack(requeue=false)` hacia el DLX. Hasta 3 intentos ante errores transitorios de base de datos.
6. **Sin Django Admin.** Necesita `auth_*`, `django_session` y `django_admin_log`, que el DDL no define y que `plan_app_user` no puede crear. Se difiere.
7. **Sin migraciones Django.** Los cuatro modelos son `managed = False`; el DDL oficial sigue siendo la única fuente.
8. **`409 ERR_SUBSCRIPTION_NOT_READY_409` con `Retry-After: 5`** cuando el evento aún no se consumió: consistencia eventual explícita, igual que `ms-profile`.
9. **Tests de integración contra el DDL real** con `postgres:16` (testcontainers) y conexión como `plan_app_user`. Sin Docker se omiten con el motivo.
10. **`pika` aislado tras `Protocol`** (`AckChannel`, `ConsumerChannel`, `AmqpConnection`). Es el único módulo con `ignore_missing_imports`, justificado en `pyproject.toml`.
11. **Python 3.14.8 en lugar de 3.12** (Regla 03 / 09): es lo instalado y Django 6.1, `mypy` 2.4 y django-stubs 6.1 lo soportan.

## Consecuencias
**Positivas**
- El dominio se prueba sin framework ni base de datos; las estrategias son la única fuente de verdad de los derechos.
- Reentregas de RabbitMQ no duplican suscripciones; los mensajes imposibles no bloquean la cola.
- Los tests detectan deriva entre la semilla de `plan_features` y las estrategias.

**Negativas / deuda**
- Si cambia un límite hay que tocar la estrategia **y** la semilla del DDL (el test avisa, pero son dos sitios).
- Regla 03 pide Python 3.12: hasta que el equipo fije una versión, el código no se ha probado en 3.12.
- `runserver` revisa migraciones al arrancar y necesita una base alcanzable; en producción se sirve con WSGI.
- Hay dos `ADR-006` pendientes de fusionar en otras ramas (web-client y `ms-profile`); este ADR toma el 007 para no colisionar.

## Diferido
- `POST /api/v1/plans/upgrade|downgrade`, el outbox con relay y la versión del evento: resueltos en [[ADR-008-ms-plan-Cambio-de-Plan-con-Outbox-Transaccional-y-Relay]].
- Ruta canónica de consulta: el sprint dice `/plans/me` y el Blueprint `/plans/current`; se implementó `/plans/me`.
- Django Admin y control de `ROLE_ADMIN` en `/api/v1/admin/plans/**` (el Gateway no hace RBAC).
- Dockerfile y servicios de `ms-plan` en el compose: resueltos en [[ADR-009-ms-plan-Imagen-Docker-y-Servicios-en-Compose]].

---
[[MOC-SymbioLink]] · [[Spec-ms-plan-Fase-1-Aprovisionamiento]] · [[Plan-ms-plan-Fase-1-Aprovisionamiento]] · [[Tareas-ms-plan-Fase-1-Aprovisionamiento]] · [[Catalogo-Eventos-AMQP-RabbitMQ]]
