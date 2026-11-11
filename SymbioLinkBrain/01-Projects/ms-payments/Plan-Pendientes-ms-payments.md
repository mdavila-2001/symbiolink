---
title: Plan de lo que falta del cobro de suscripciones (ms-payment)
type: project-plan
status: proposed
date: 2026-11-11
tags: [ms-payment, planning, payments]
related: ["[[ADR-016-ms-payments-Servicio-Aparte-Checkout-Alojado-y-Webhook]]", "[[Estado-ms-payment-Scaffold-Gradle]]", "[[Catalogo-Eventos-AMQP-RabbitMQ]]", "[[Catalogo-Contratos-Endpoints-REST]]", "[[Product-Backlog]]"]
---

# Plan de lo que falta del cobro de suscripciones

> [!NOTE] Punto de partida (2026-11-11)
> **Hecho y probado:** `ms-payment` (checkout, estado, webhook mock, expiración, outbox y relay a RabbitMQ; 44 tests) y el consumidor de `ms-plan` (`payment.succeeded` → plan pagado, `payment.failed` → `PAST_DUE`; 193 tests con broker y Postgres reales). Ramas: `feat/ms-payment-scaffold` y `feat/ms-plan-payment-consumer` (apilada sobre la primera).
> **No existe todavía:** el servicio en el compose, la ruta en el gateway, ninguna base de pagos en el stack E2E, nada en el web-client, ni el E2E del flujo.

## Decisión de diseño que condiciona todo
El webhook mock hoy valida una firma débil (acepta el secreto o cualquier valor `mock_sig_*`). **No debe quedar público en el gateway.** Propuesta: la página `mock-checkout` llama a un endpoint **autenticado** `POST /api/v1/payments/{id}/mock-outcome` (anti-IDOR `(id, accountId)`, solo con `payment.gateway.provider=mock`) que ejecuta el mismo caso de uso que el webhook. El webhook queda solo para la red interna y para una pasarela real futura, con firma verificada de verdad.

## Fases (en orden de dependencia)

### Fase 1: dejar el servicio operable en el stack (backend, sin dependencias externas)
| # | Tarea | Hecho cuando |
| :--- | :--- | :--- |
| 1.1 | Servicio `ms-payment` en `docker-compose.yml` (perfil `apps`, `expose: 8083`, `SPRING_RABBITMQ_HOST`, `.env` con `payments_app_user`) | `docker compose --profile apps up` lo deja `healthy` con Rabbit UP |
| 1.2 | Base de pagos en el stack E2E (`init-databases.sh`, `docker-compose.e2e.yml`, `e2e.env`) y en `health-targets.mjs` | el DDL 07 se aplica solo en el Postgres desechable |
| 1.3 | Endpoint `POST /payments/{id}/mock-outcome` (SUCCEEDED / FAILED) y retirar el prefijo `mock_sig_*` | tests de API: otra cuenta 404, sin sesión 401, id inexistente 404 |

### Fase 2: gateway
| # | Tarea | Hecho cuando |
| :--- | :--- | :--- |
| 2.1 | Servicio `payment` (`MS_PAYMENT_URL`) y ruta `/api/v1/payments/**` en `service-routes.ts` | `service-routes.spec.ts` la cubre; el JWT se exige |
| 2.2 | `MS_PAYMENT_URL` en el compose del gateway; verificar que `X-Account-Id` llega a `ms-payment` | prueba por el gateway: checkout → 201 |
| 2.3 | El webhook **no** se publica (queda fuera de `public-routes.ts`); test que lo asegura | `/payments/webhooks/*` por el gateway → 401/404 |

### Fase 3: web-client (Angular)
| # | Tarea | Hecho cuando |
| :--- | :--- | :--- |
| 3.1 | `PaymentApiClient` + modelos (`checkout-sessions`, `GET /payments/{id}`) | specs con `HttpTestingController` |
| 3.2 | "Pasar al Plan Pro/Enterprise" crea el checkout y redirige a `checkoutUrl` (reemplaza `plans/upgrade`) | spec del facade; el botón ya no llama al upgrade directo |
| 3.3 | Página `/dashboard/payments/mock-checkout?session_id=` (Pagar / Fallar / Cancelar) | specs; accesible; sin datos de tarjeta |
| 3.4 | Pantalla de retorno: consulta `GET /payments/{id}` y `GET /plans/me` con reintentos (consistencia eventual, ADR-016) | muestra PRO tras el evento; mensaje si se demora |
| 3.5 | Aviso de `PAST_DUE` en el dashboard | spec con estado `PAST_DUE` |

### Fase 4: cerrar el circuito en `ms-plan`
| # | Tarea | Hecho cuando |
| :--- | :--- | :--- |
| 4.1 | Retirar o proteger `POST /api/v1/plans/upgrade` (ADR-016 §8); el downgrade sigue igual | un cliente ya no sube a PRO gratis; tests actualizados |
| 4.2 | Job de reconciliación: pagos `SUCCEEDED` sin plan aplicado | decidir si entra en este sprint |

### Fase 5: E2E y evidencia
| # | Tarea | Hecho cuando |
| :--- | :--- | :--- |
| 5.1 | Paso nuevo en el runner del Sprint 02: registro → checkout → `mock-outcome` → plan PRO por el consumidor | informe del runner en verde |
| 5.2 | Camino de fallo: pago fallido deja `PAST_DUE`; reintento exitoso vuelve a `ACTIVE` | idem |
| 5.3 | Video de avance del flujo | grabado contra el stack real |

### Fase 6: calidad y documentación
| # | Tarea |
| :--- | :--- |
| 6.1 | `ArchUnit` en `ms-payment` (el ADR lo promete) y payload del outbox con `ObjectMapper` en vez de concatenar texto |
| 6.2 | SonarQube de `ms-payment` y del cambio en `ms-plan` (Rating A) |
| 6.3 | Actualizar [[Guia-Crear-ms-payments-Spring-Boot]] (hoy asume Maven; el scaffold es Gradle) y unificar el nombre `ms-payment` / `ms-payments` |
| 6.4 | Endpoints de pagos en [[Catalogo-Contratos-Endpoints-REST]] y historias en [[Product-Backlog]] |
| 6.5 | Aplicar el DDL 07 en Neon (sin credenciales hoy) y confirmar que los scripts de rotación incluyen `payments` |
| 6.6 | Descartar la rama local `feat/ms-payments-own-gateway-ddl` (DDL v2) si se confirma el modelo actual |

## Preguntas abiertas
**Para Marcelo:** ¿endpoint `mock-outcome` autenticado en vez de webhook público (recomendado)? ¿TTL de pagos pendientes en 30 minutos? ¿Se retira el upgrade directo en este sprint?

**Para el Product Owner** (ADR-016 sigue en `proposed`): periodo de gracia ante `PAST_DUE` (hoy conserva los derechos sin límite), si `ENTERPRISE` se compra por checkout, mensual y/o anual, reembolsos.

## Camino crítico
1.1 → 2.1/2.2 → 3.2/3.3 → 5.1. Las fases 1 y 2 son de backend (Marcelo); la fase 3 es de frontend y puede arrancar en paralelo con un contrato fijo (los DTOs de `ms-payment` ya están definidos).

---
[[MOC-SymbioLink]] · [[Estado-ms-payment-Scaffold-Gradle]]
