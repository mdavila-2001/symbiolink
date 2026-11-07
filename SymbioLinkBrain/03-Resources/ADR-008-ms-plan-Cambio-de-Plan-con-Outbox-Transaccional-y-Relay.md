---
title: "ADR-008: ms-plan cambia de plan con Outbox transaccional y un relay con confirmaciones"
type: adr
status: accepted
tags:
  - architecture/outbox
  - service/ms-plan
  - messaging/reliability
  - infra/neon
aliases:
  - "ADR-008"
date: 2026-11-07
updated: 2026-11-07
related:
  - "[[MOC-SymbioLink]]"
  - "[[ADR-002-Topologia-AMQP-Declarativa-y-Usuarios-Dev]]"
  - "[[ADR-003-Rol-DML-de-Aplicacion-y-Nomenclatura-BD]]"
  - "[[ADR-007-ms-plan-Dominio-Inmutable-Strategy-e-Inbox-Idempotente]]"
  - "[[Spec-ms-plan-Fase-4-Cambio-de-Plan]]"
  - "[[Catalogo-Eventos-AMQP-RabbitMQ]]"
---

# ADR-008: Cambio de plan con Outbox transaccional y relay con confirmaciones

> [!IMPORTANT]
> El cambio de plan y su `EntitlementsChangedIntegrationEvent` se escriben **en la misma transacción**. Nada se publica dentro de la petición HTTP: un relay aparte lo envía a RabbitMQ con confirmaciones, al menos una vez y en orden.

## Contexto
Al subir o bajar de plan, `ms-profile` debe enterarse (cascada de downgrade). Publicar en RabbitMQ dentro de la petición puede perder el evento (broker caído tras el commit) o anunciar un cambio que luego se revierte. La tabla `plan_infra.outbox_messages` ya existe en el DDL, y `plan_core.subscriptions` no tiene columna de versión.

## Decisión
1. **Outbox transaccional.** `ChangePlanUseCase` bloquea la fila de la suscripción (`SELECT … FOR UPDATE`), cambia el plan y añade el evento al outbox en una transacción. Si el evento no se puede registrar, el plan no cambia (probado).
2. **Transiciones explícitas.** `UPGRADE_TO_PRO` solo desde `BASICO`; `DOWNGRADE_TO_BASICO` desde `PRO` o `ENTERPRISE`. Cualquier otra combinación es `409 ERR_INVALID_PLAN_TRANSITION_409` (no se acepta como no-op silencioso). El catálogo REST solo define `UpgradeToPro` y `DowngradeToBasic`.
3. **Versión del evento = eventos previos de la cuenta + 1.** No hay columna de versión en `subscriptions`, así que se cuenta en el outbox mientras la fila está bloqueada: dos cambios concurrentes se serializan y cada uno obtiene su propio número. Empieza en 1, por encima del `0` por defecto de la proyección de `ms-profile`.
4. **El sobre completo se guarda en `payload`** (JSONB) tal como lo define el catálogo AMQP; el `id` de la fila es el `eventId` y el `message_id` AMQP.
5. **Relay con `SKIP LOCKED`.** `RelayOutboxUseCase` toma un lote de pendientes (`FOR UPDATE SKIP LOCKED`, más antiguos primero), publica y marca `published_at`. Al primer fallo del broker registra el intento y se detiene, para que los eventos de una cuenta no se adelanten.
6. **Publicación fiable.** `AmqpEventPublisher` usa confirmaciones del broker, `mandatory=True` (un mensaje sin cola se rechaza en vez de perderse), `delivery_mode = 2` y reconecta tras cualquier fallo. Ningún `pika` sale del `Protocol` de `amqp_types`.
7. **Proceso aparte:** `python manage.py run_outbox_relay` (lote y espera configurables con `OUTBOX_BATCH_SIZE` y `OUTBOX_POLL_SECONDS`).
8. **Sin `search_path` como opción de arranque.** El pooler de Neon (PgBouncer) lo rechaza (`unsupported startup parameter`). Basta con el `ALTER ROLE plan_app_user SET search_path` del DDL. Se descubrió al probar contra la base real; los tests con contenedor no lo habrían detectado.
9. **Pruebas con un RabbitMQ real.** El broker de prueba carga la topología directamente de `infra/rabbitmq/definitions.json`, así que no puede desfasarse. Verifica `ack`, dead-lettering y confirmaciones de verdad, no con dobles.

## Consecuencias
**Positivas**
- No se pierde ni se inventa ningún evento: o están el plan nuevo y su evento, o ninguno.
- Orden por cuenta y versión monótona sin tocar el DDL.
- Varios relays pueden convivir sin duplicar envíos.

**Negativas / deuda**
- Entrega **al menos una vez**: un fallo entre la confirmación y el commit reenvía el evento; los consumidores deben ser idempotentes por `eventId` (el de `ms-profile` ya lo es).
- La versión depende de que nadie borre filas del outbox; si se purga, habrá que guardar el contador en otra parte.
- El relay mantiene bloqueadas las filas del lote mientras publica; el lote es pequeño (50 por defecto).
- `ms-profile` aún no consume `profile.entitlements-changed.queue` (su rama solo trae el listener de registro): hasta entonces los eventos se acumulan en esa cola.
- Sin cobro real: el cambio de plan no pasa por ninguna pasarela.

## Diferido
- Django Admin (necesita `auth_*` y `django_session`, ausentes del DDL; pendiente de decisión del PO).
- `PATCH /api/v1/admin/plans/:tier/limits` y control de `ROLE_ADMIN`.
- Purga de filas publicadas del outbox.
- Dockerfile y servicios de `ms-plan` en el compose: resueltos en [[ADR-009-ms-plan-Imagen-Docker-y-Servicios-en-Compose]].

---
[[MOC-SymbioLink]] · [[Spec-ms-plan-Fase-4-Cambio-de-Plan]] · [[ADR-007-ms-plan-Dominio-Inmutable-Strategy-e-Inbox-Idempotente]] · [[Catalogo-Eventos-AMQP-RabbitMQ]] · [[ADR-002-Topologia-AMQP-Declarativa-y-Usuarios-Dev]]
