---
title: "ADR-016: Cobro de suscripciones con checkout alojado y webhook idempotente dentro de ms-plan"
type: adr
status: proposed
tags:
  - architecture/payments
  - service/ms-plan
  - security/zero-trust
  - messaging/reliability
aliases:
  - "ADR-016"
date: 2026-11-09
updated: 2026-11-09
related:
  - "[[MOC-SymbioLink]]"
  - "[[ADR-007-ms-plan-Dominio-Inmutable-Strategy-e-Inbox-Idempotente]]"
  - "[[ADR-008-ms-plan-Cambio-de-Plan-con-Outbox-Transaccional-y-Relay]]"
  - "[[Spec-ms-plan-Fase-4-Cambio-de-Plan]]"
  - "[[Fase-4-Planes-y-Cuotas-Multi-Perfil]]"
  - "[[Catalogo-Contratos-Endpoints-REST]]"
  - "[[Seguridad-Zero-Trust-y-Anti-IDOR]]"
---

# ADR-016: Cobro de suscripciones con checkout alojado y webhook idempotente dentro de ms-plan

> [!WARNING] Propuesta
> Esta nota **no está aceptada**. La decisión final es del Product Owner y del equipo. Hasta entonces `status: proposed`; ningún código depende de ella.

## Contexto
Los planes tienen precio (`PRO` $9.99, `ENTERPRISE` $29.99), pero hoy el cambio de plan **no cobra**: `POST /api/v1/plans/upgrade` cambia el plan al instante y la Fase 4 dejó la pasarela fuera de alcance de forma explícita ([[ADR-008-ms-plan-Cambio-de-Plan-con-Outbox-Transaccional-y-Relay]], [[Spec-ms-plan-Fase-4-Cambio-de-Plan]]). Cualquier cuenta puede subir a PRO gratis. Ningún ADR, fase ni historia del backlog trata el cobro.

`ms-plan` ya tiene lo que un flujo de pago necesita: dominio inmutable con Strategy ([[ADR-007-ms-plan-Dominio-Inmutable-Strategy-e-Inbox-Idempotente]]), inbox idempotente y outbox transaccional con relay ([[ADR-008-ms-plan-Cambio-de-Plan-con-Outbox-Transaccional-y-Relay]]).

## Decisión propuesta
1. **El cobro vive en `ms-plan`**, no en un microservicio nuevo. Se mantiene un único dueño del estado de la suscripción.
2. **Checkout alojado por la pasarela** (por ejemplo Stripe Checkout). Ningún dato de tarjeta toca el web client, el gateway ni los microservicios, lo que deja el proyecto fuera del alcance PCI.
3. **Nuevo endpoint** `POST /api/v1/plans/checkout-session` (autenticado): crea la sesión de pago para el plan pedido y devuelve la URL de la pasarela.
4. **Webhook firmado** de la pasarela hacia `ms-plan`, expuesto como ruta pública en el gateway. Se valida la **firma de la pasarela** en lugar del JWT, con la clave en variable de entorno.
5. **Idempotencia por identificador de evento** de la pasarela, reutilizando el patrón del inbox. Un evento repetido no cambia nada.
6. **Estados nuevos de suscripción**, por ejemplo `PENDING_PAYMENT` y `PAST_DUE`. El plan solo cambia a `PRO`/`ENTERPRISE` cuando el pago está **confirmado**; el cambio de plan y su `EntitlementsChangedIntegrationEvent` siguen escribiéndose en una transacción con outbox, como hoy.
7. **El upgrade directo deja de existir en producción.** `upgrade` pasa a significar "pago confirmado → cambio de plan". El downgrade sigue siendo una decisión del usuario (con la política de cascada ya definida).

## Alternativas consideradas
| Alternativa | Por qué no (por ahora) |
| :--- | :--- |
| `ms-payments` como servicio separado desde el inicio | Duplica el dominio de suscripciones y obliga a coordinar dos servicios en cada cambio de plan, para un solo proveedor y dos planes de pago. |
| Dejar el upgrade sin cobro | Imposible con suscripciones de pago: cualquiera sube a PRO gratis. |
| Formulario de tarjeta propio | Trae a los servicios el alcance PCI y el riesgo de custodiar datos de pago. |

## Consecuencias
**Positivas**
- Cambio acotado: reutiliza inbox, outbox y la Strategy de planes de `ms-plan`.
- Sin datos de tarjeta en la plataforma.

**Costos y riesgos**
- El gateway necesita una ruta pública nueva para el webhook (verificación de firma, tamaño máximo del cuerpo y límite de peticiones).
- Hay que decidir qué pasa con pagos fallidos, reintentos, cancelaciones y reembolsos (`PAST_DUE`, periodo de gracia, cascada de downgrade).
- Cambia el contrato del upgrade y la UI del web client (botón "Pasar al Plan Pro" → redirección al checkout).
- Los E2E necesitan la pasarela en modo de prueba o un doble; el Postgres desechable no basta.

## Cuándo reabrir la decisión (extraer `ms-payments`)
Varias pasarelas, facturación o impuestos propios, reembolsos con auditoría fiscal, o un equipo dedicado a pagos. La arquitectura hexagonal de `ms-plan` permite extraer el adaptador sin reescribir el dominio.

## Preguntas abiertas para el Product Owner
- ¿Qué pasarela, y qué países o monedas se cobran?
- ¿Mensual solamente o también anual? (`BillingPeriod` ya existe en el dominio.)
- ¿Periodo de gracia ante un pago fallido antes de bajar de plan?
- ¿`ENTERPRISE` se contrata por checkout o con contacto comercial?

---
[[MOC-SymbioLink]] · [[Fase-4-Planes-y-Cuotas-Multi-Perfil]] · [[Seguridad-Zero-Trust-y-Anti-IDOR]]
