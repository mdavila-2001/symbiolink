---
title: "Plan: Aprovisionamiento de Plan BASICO y Consulta de Plan en ms-plan (Fase 1)"
type: project
status: accepted
tags:
  - project/sprint-01
  - project/fase-1
  - service/ms-plan
  - sdd/plan
aliases:
  - "Plan ms-plan Fase 1"
date: 2026-11-07
updated: 2026-11-07
owner: "Marcelo"
branch: "feat/ms-plan-fase-1-aprovisionamiento"
related:
  - "[[Spec-ms-plan-Fase-1-Aprovisionamiento]]"
  - "[[Tareas-ms-plan-Fase-1-Aprovisionamiento]]"
  - "[[ADR-007-ms-plan-Dominio-Inmutable-Strategy-e-Inbox-Idempotente]]"
  - "[[Flujo-Aprovisionamiento-Plan-ms-plan-Fase-1.canvas]]"
  - "[[Sprint-01-identidad-planes-diseno-componentes]]"
  - "[[MOC-SymbioLink]]"
---

# 🛠️ Plan de Implementación: `ms-plan` Fase 1

**Rama:** `feat/ms-plan-fase-1-aprovisionamiento` (desde `dev`) · **Spec:** [[Spec-ms-plan-Fase-1-Aprovisionamiento]] · **Tareas:** [[Tareas-ms-plan-Fase-1-Aprovisionamiento]] · **Ventana:** Hito 1 del sprint (Días 1-6)

> [!IMPORTANT]
> Solo se tocan los archivos del Blast Radius (§5). Las tablas existen en `infra/database/migrations/03_symbiolink_plan_db.sql` y la topología AMQP en `infra/rabbitmq/definitions.json`: el servicio solo las **usa**.

## 1. Resumen
Tres capacidades sobre el scaffold vacío de `apps/symbiolink-ms-plan`: (1) consumer idempotente que crea la suscripción `BASICO`, (2) consulta del plan propio con los derechos calculados por la **estrategia** del plan, (3) identidad por cabecera del Gateway con errores RFC 9457.

## 2. Contexto técnico
| Ítem | Valor |
| :--- | :--- |
| Lenguaje / framework | Python 3.14.8, Django 6.1.2 (vistas planas, sin DRF ni Ninja), psycopg 3.3.8, pika 1.4.4 |
| Persistencia | NeonDB `symbiolink_plan_db`, esquemas `plan_core` / `plan_infra`, rol `plan_app_user` (DML). Modelos Django `managed = False` |
| Mensajería | `plan.user-registered.queue` (routing `identity.user.registered`), DLX `symbiolink.events.dlx`; el servicio no declara topología |
| Identidad | Cabecera `X-Account-Id` inyectada por el Gateway |
| Tests | pytest 9 + pytest-django 4.14 + testcontainers 4.15 (`postgres:16` con el DDL real) |
| Tipado | `mypy --strict` 2.4.1 + django-stubs 6.1.2; `pika` aislado tras `Protocol` |

## 3. Constitution Check
| Gate | Cómo se cumple | Estado |
| :--- | :--- | :--- |
| Dominio sin Django/ORM ([[03-python-django-clean]] §1) | `tests/architecture/test_layer_dependencies.py` parsea el AST de `domain/` y `application/` y falla ante `django`, `pika`, `psycopg`, `rest_framework` o capas externas (verificado con una violación deliberada) | ✅ |
| Entidades inmutables | `@dataclass(frozen=True)` + `NewType` + Special Case (`QuotaLimit.unlimited_quota()`, `NO_PERIOD_END`, `MissingSubscription`) en vez de `None` | ✅ |
| Strategy sin `if/elif` ([[00-constitucion-arquitecto]] OCP) | `PlanStrategyRegistry` resuelve por diccionario `tier → estrategia` | ✅ |
| Estructura de capas ([[08-framework-cli-scaffolding]] §4) | `domain/models`, `domain/ports` (`abc.ABC`), `application/use_cases`, `application/dto`, `infrastructure/{persistence,adapters,messaging}`, `interfaces/api` | ✅ |
| RFC 9457 | `ProblemCode` + `to_problem_response` con los 8 campos | ✅ |
| Idempotencia de consumers ([[Catalogo-Eventos-AMQP-RabbitMQ]]) | `inbox_events` y `subscriptions` con `ON CONFLICT DO NOTHING` en una sola transacción | ✅ |
| DB-per-service / DML only ([[05-persistencia-seguridad-db]]) | Sin migraciones Django; los tests aplican el DDL oficial | ✅ |
| Python 3.12 ([[09-convenciones-codigo]]) | **Desviación justificada**: 3.14.8, ver [[ADR-007-ms-plan-Dominio-Inmutable-Strategy-e-Inbox-Idempotente]] | ⚠️ |

## 4. Diseño

### 4.1 Flujo
```mermaid
sequenceDiagram
    autonumber
    participant Rabbit as RabbitMQ
    participant C as UserRegisteredInboxConsumer
    participant H as UserRegisteredMessageHandler
    participant UC as ProvisionBasicSubscriptionUseCase
    participant GW as API Gateway
    participant V as PlanMeView
    participant DB as NeonDB plan_db

    Rabbit->>C: identity.user.registered
    C->>H: InboundMessage
    H->>UC: ProvisionBasicSubscriptionCommand
    UC->>DB: INSERT inbox_events ON CONFLICT DO NOTHING
    UC->>DB: INSERT subscriptions ON CONFLICT (account_id) DO NOTHING
    H-->>Rabbit: ack (o nack sin requeue → DLX)
    GW->>V: GET /api/v1/plans/me (X-Account-Id)
    V->>DB: SELECT subscription + plan_definition
    V-->>GW: 200 con derechos de la estrategia / 409 Retry-After: 5
```

### 4.2 Decisiones de diseño
- **Las estrategias son la autoridad de los derechos**; `plan_definitions` es la autoridad de id, nombre y precio. Un test de integración compara la semilla de `plan_features` con cada estrategia para detectar deriva.
- **Un `-1` en el contrato, `NULL` en la base, `QuotaLimit.unlimited_quota()` en el dominio.** La traducción vive en el read model.
- **El hilo de reintentos distingue** error transitorio de base de datos (reintenta), mensaje malformado y error de dominio (`nack` sin reencolar) y éxito (`ack`).
- **`PlanMeView.use_case` es atributo de clase** porque `View.as_view(**kwargs)` solo acepta claves que ya existan en la clase; los tests lo sustituyen con `as_view(use_case=...)`.

## 5. Blast Radius (archivos)
- `apps/symbiolink-ms-plan/`: `config/{settings,urls}.py`, `manage.py`, `pyproject.toml`, `requirements{,-dev}.txt`, `.env.example`, `plans/**`, `tests/**`.
- `SymbioLinkBrain/`: esta carpeta, `03-Resources/ADR-007-…`, `05-Canvas/Flujo-Aprovisionamiento-Plan-ms-plan-Fase-1.canvas`, y enlaces en `MOC-SymbioLink`, `Sprint-01-…`, `Fase-1-Registro-y-Alta-Identity` y `Catalogo-Contratos-Endpoints-REST`.
- **No se toca**: el DDL ni `Especificacion-DDL`, `Fase-4`, `Product-Backlog` (los modifica la rama de `ms-profile`), ni `docs/sprints/`.

## 6. Riesgos
| Riesgo | Mitigación |
| :--- | :--- |
| `pika` sin tipos | `Protocol` en `amqp_types.py`; solo `ignore_missing_imports` para `pika.*`, con comentario |
| `flush` ignora tablas `managed = False` | Fixture `clean_plan_tables` con `DELETE` (el rol no tiene `TRUNCATE`) |
| pytest-django intentaría `CREATE DATABASE` | `django_db_setup` sobrescrito a nivel de sesión |
| Conflictos de vault con la rama de `ms-profile` | Ediciones localizadas; el segundo en fusionar resuelve |

## 🔗 Navegación
- [[Spec-ms-plan-Fase-1-Aprovisionamiento]] · [[Tareas-ms-plan-Fase-1-Aprovisionamiento]] · [[ADR-007-ms-plan-Dominio-Inmutable-Strategy-e-Inbox-Idempotente]] · [[Sprint-01-identidad-planes-diseno-componentes]] · [[MOC-SymbioLink]]
