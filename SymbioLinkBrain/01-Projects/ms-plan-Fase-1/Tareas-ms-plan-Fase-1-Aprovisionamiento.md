---
title: "Tareas: Aprovisionamiento de Plan BASICO y Consulta de Plan en ms-plan (Fase 1)"
type: project
status: done
tags:
  - project/sprint-01
  - project/fase-1
  - service/ms-plan
  - sdd/tasks
aliases:
  - "Tareas ms-plan Fase 1"
  - "Tarea 1.4 Marcelo"
date: 2026-11-07
updated: 2026-11-07
owner: "Marcelo"
related:
  - "[[Spec-ms-plan-Fase-1-Aprovisionamiento]]"
  - "[[Plan-ms-plan-Fase-1-Aprovisionamiento]]"
  - "[[ADR-007-ms-plan-Dominio-Inmutable-Strategy-e-Inbox-Idempotente]]"
  - "[[Sprint-01-identidad-planes-diseno-componentes]]"
  - "[[MOC-SymbioLink]]"
---

# ✅ Tareas: `ms-plan` Fase 1 (Tarea 1.4 · Marcelo)

> [!IMPORTANT]
> Se ejecuta **un hito a la vez**: se escribe el test primero (TDD), se implementa, se corre la verificación y recién entonces se marca `[x]`. Cada hito es un commit Conventional en `feat/ms-plan-fase-1-aprovisionamiento`.

## 📐 DoD común (aplica a TODO hito)
1. Test escrito antes del código y en verde; ningún test previo roto ni borrado.
2. Funciones ≤ 20 líneas, ≤ 3 parámetros, complejidad cognitiva ≤ 8, sin flags booleanos propios, sin `None` entre capas.
3. `mypy --strict .` con 0 errores y 0 `type: ignore` / `noqa`.
4. Nombres según [[09-convenciones-codigo]] (`snake_case.py`, tests `test_*.py`).
5. `git status --short` solo con lo tocado antes de cada commit.

## 🗺️ Mapa de hitos
| Hito | Entrega | Commit |
| :--- | :--- | :--- |
| **A** Base técnica | Ajustes por entorno, dependencias fijadas, `startapp` reestructurado en 4 capas | `feat(plan): bootstrap env-driven settings, pinned dependencies and clean app layout` |
| **B** Dominio puro | Value Objects, `QuotaLimit`, `Subscription`, Strategy (Basic/Pro/Enterprise), registry y puertos `abc.ABC` | `feat(plan): add immutable plan domain with entitlement strategies and ports` |
| **C** Casos de uso | `ProvisionBasicSubscriptionUseCase` y `GetAccountPlanUseCase` | `feat(plan): provision basic subscriptions and read account plans through use cases` |
| **D** Persistencia | Modelos `managed = False`, mappers, repositorios con `ON CONFLICT` y tests contra el DDL real | `feat(plan): persist subscriptions and inbox events on unmanaged django models` |
| **E** Consumer | Parser, handler con reintentos y DLQ, consumer `pika` aislado y comando de gestión | `feat(plan): consume identity.user.registered with an idempotent inbox handler` |
| **F** API | `GET /api/v1/plans/me`, `GET /health`, seguridad por cabecera y RFC 9457 | `feat(plan): expose GET /api/v1/plans/me and /health with rfc 9457 problem details` |
| **G** Cierre | Quality gates, writeback al vault, PR | `docs(brain): record ADR-007 and the ms-plan phase 1 spec, plan and tasks` |

---

## 📍 Hito A: Base técnica
**DoD:** `manage.py check` sin problemas; `mypy --strict` verde sobre el esqueleto; `settings.py` se importa sin `.env`.
- [x] **A.1** `settings.py` por entorno (PostgreSQL, AMQP, `SECRET_KEY` efímera si falta), sin `django.contrib.*`.
- [x] **A.2** `requirements.txt` / `requirements-dev.txt` fijados; `pyproject.toml` con `mypy` estricto, plugin de Django y override documentado para `pika`.
- [x] **A.3** `startapp plans` reestructurado en `domain`, `application`, `infrastructure`, `interfaces`; borrados `admin.py`, `models.py`, `views.py`, `tests.py` y `migrations/`.

## 📍 Hito B: Dominio puro
**DoD:** estrategias con los valores de cada plan; `PlanStrategyRegistry` sin `if/elif`; el test AST de arquitectura falla ante una violación.
- [x] **B.1** Identificadores, `PlanTier`, `SubscriptionStatus`, `QuotaLimit`, `Entitlements`, `BillingPeriod` y `Subscription`/`MissingSubscription`.
- [x] **B.2** `PlanEntitlementStrategy` + `Basic`, `Pro` y `Enterprise` + `PlanStrategyRegistry`.
- [x] **B.3** Puertos `abc.ABC` y `test_layer_dependencies.py` (comprobado una vez con una violación deliberada y retirada).

## 📍 Hito C: Casos de uso
**DoD:** idempotencia por `eventId` y por `accountId`; una sola transacción; `-1` para ilimitado.
- [x] **C.1** `ProvisionBasicSubscriptionUseCase` con `ProvisioningPorts`.
- [x] **C.2** `GetAccountPlanUseCase` y `AccountPlanView`.

## 📍 Hito D: Persistencia
**DoD:** 13 tests de integración en verde contra `postgres:16` con el DDL oficial, como `plan_app_user`.
- [x] **D.1** Modelos `managed = False`, `mappers.py` (`NULL` ↔ `NO_PERIOD_END`) y `PlanDefinitionRepository`.
- [x] **D.2** `SubscriptionRepository` y `ProcessedEventRepository` con `INSERT … ON CONFLICT DO NOTHING`.
- [x] **D.3** `conftest.py` con testcontainers, `django_db_setup` sobrescrito y limpieza con `DELETE`.

## 📍 Hito E: Consumer
**DoD:** `ack` en éxito y duplicado; `nack(requeue=false)` ante mensaje corrupto, error de dominio o reintentos agotados.
- [x] **E.1** `parse_user_registered` y `MalformedUserRegisteredMessage`.
- [x] **E.2** `UserRegisteredMessageHandler` con `RetryPolicy` (3 intentos).
- [x] **E.3** `UserRegisteredInboxConsumer` (sin declarar topología, cierre en `finally`) y `run_user_registered_consumer`.

## 📍 Hito F: API
**DoD:** 200 / 401 / 409 con `Retry-After` / 404 RFC 9457; el 401 no toca la base de datos.
- [x] **F.1** `authenticate`, `ProblemCode` y `to_problem_response`.
- [x] **F.2** `PlanMeView`, `HealthView`, serializer camelCase y `urls`.

## 📍 Hito G: Cierre
**DoD:** quality gates verdes y evidencia registrada.
- [x] **G.1** `pytest`: **97 pasan** (84 unitarios + 13 de integración con Docker).
- [x] **G.2** `mypy --strict .`: 0 errores en 102 archivos. `grep "type: ignore\|noqa"`: vacío.
- [x] **G.3** `manage.py check --deploy` con configuración de producción: 0 problemas (4 avisos que no aplican a una API interna, silenciados con justificación en `settings.py`).
- [x] **G.4** `node infra/scripts/check-infra-guardrails.mjs`: 10/10.
- [x] **G.5** Writeback: este conjunto de notas, [[ADR-007-ms-plan-Dominio-Inmutable-Strategy-e-Inbox-Idempotente]], el canvas y los enlaces en el MOC, el sprint y el catálogo REST.
- [x] **G.6** SonarQube local (`sonarqube:community`): Fiabilidad A, Seguridad A, Mantenibilidad A, 0 issues, 95,6 % de cobertura; Quality Gate aprobada (detalle en [[Spec-ms-plan-Fase-4-Cambio-de-Plan]]).
- [ ] **G.7** Revisión de Mario o Serres.

## ⏭️ Resto de US-04
- `upgrade`/`downgrade`, outbox, relay y versión del evento: hechos en [[Spec-ms-plan-Fase-4-Cambio-de-Plan]] y [[ADR-008-ms-plan-Cambio-de-Plan-con-Outbox-Transaccional-y-Relay]].
- Django Admin (requiere cambiar el DDL o el modelo de privilegios): pendiente de decisión del PO.

## 🔗 Navegación
- [[Spec-ms-plan-Fase-1-Aprovisionamiento]] · [[Plan-ms-plan-Fase-1-Aprovisionamiento]] · [[Sprint-01-identidad-planes-diseno-componentes]] · [[MOC-SymbioLink]]
