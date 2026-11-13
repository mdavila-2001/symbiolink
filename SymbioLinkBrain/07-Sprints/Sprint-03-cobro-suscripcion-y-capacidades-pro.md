---
title: "Sprint 03: Cobro de Suscripción y Capacidades PRO"
type: sprint
status: planned
sprint: 3
goal: "Un creador pasa a PRO pagando (checkout simulado, el plan cambia por evento) y usa lo que PRO habilita (enlaces programados, ocultar marca y templates premium), con una cascada de downgrade que protege sus perfiles."
start: 2026-11-30
end: 2026-12-13
committed_points: 21
done_points: 0
tags:
  - project/sprint-03
  - service/ms-payment
  - service/ms-plan
  - service/ms-profile
  - gateway/routing
  - frontend/angular
aliases:
  - "Sprint 3"
  - "Sprint 03"
  - "Sprint 03: Cobro y Capacidades PRO"
date: 2026-11-13
updated: 2026-11-13
related:
  - "[[Product-Backlog]]"
  - "[[MOC-SymbioLink]]"
  - "[[Sprint-02-fachada-publica-perfil-y-analitica]]"
  - "[[Fase-3-Gestion-de-Enlaces-y-Programacion]]"
  - "[[Fase-4-Planes-y-Cuotas-Multi-Perfil]]"
  - "[[ADR-016-ms-payments-Servicio-Aparte-Checkout-Alojado-y-Webhook]]"
  - "[[ADR-013-ms-profile-Identidad-por-Cabecera-y-Cuota-No-Lista]]"
  - "[[Catalogo-Contratos-Endpoints-REST]]"
  - "[[Catalogo-Eventos-AMQP-RabbitMQ]]"
  - "[[Estado-ms-payment-Scaffold-Gradle]]"
  - "[[Sprints.base]]"
---

# 🏃 Sprint 03: Cobro de Suscripción y Capacidades PRO

> [!IMPORTANT]
> **Sprint Goal propuesto:** Un creador pasa a PRO pagando (checkout simulado, el plan cambia por evento) y usa lo que PRO habilita (enlaces programados, ocultar marca y templates premium), con una cascada de downgrade que protege sus perfiles.
>
> **Estado:** propuesta de planificación, `status: planned`. El Sprint Goal, el compromiso de puntos y las decisiones de la sección "Decisiones del Product Owner" quedan pendientes de aprobación del PO antes del inicio (2026-11-30).

---

## 📍 Estado de entrada (a 2026-11-13)

- **Sprint 02** (16 a 29 nov, 26 pts comprometidos, [[Sprint-02-fachada-publica-perfil-y-analitica]]): en `dev` solo consta **US-09** (8 pts, cerrada el 2026-11-11). El **PR #46** propone el cierre completo (26/26 pts Done) y sigue abierto, sin fusionar. Si no se fusiona, lo pendiente pasa a este sprint y desplaza primero a **US-12**.
- **Historial de velocidad:** con el cierre del PR #46 serían 3 sprints cerrados (10, 18 y 26 pts) y el forecast, el promedio de los 3: **18 pts**. El compromiso propuesto (21 pts) lo supera en 3 pts; sin ese cierre no hay historial suficiente y los 21 pts son solo una elección de capacidad.
- **Cobro ([[ADR-016-ms-payments-Servicio-Aparte-Checkout-Alojado-y-Webhook]], `proposed`):**
  - En `dev` (PR #44): servicio `ms-payment` con checkout idempotente, consulta con anti-IDOR, webhook de la pasarela simulada, expiración de pendientes y outbox con relay a RabbitMQ (`payment.succeeded` / `payment.failed`) hacia `plan.payment-result.queue` ([[Catalogo-Eventos-AMQP-RabbitMQ]]).
  - Rama `feat/ms-plan-payment-consumer` (subida, sin PR): consumidor en `ms-plan` que aplica el plan pagado y deja `PAST_DUE` ante un cobro fallido.
  - Pendiente de integrar: endpoint `mock-outcome`, servicio en `docker-compose` y base de pagos en el stack E2E. Estado técnico en [[Estado-ms-payment-Scaffold-Gradle]].
- **Hoy `POST /api/v1/plans/upgrade` cambia a PRO sin cobrar** (ADR-016 §8): es la brecha que este sprint cierra.
- **Decisión previa del PO (Sprint 02):** la programación de enlaces (`PATCH /links/:id/schedule`) y `HideBranding` se entregan en este sprint.

---

## 👥 Dinámica de Equipo (distribución sugerida)

La distribución respeta los dominios del Sprint 02 y se ajusta en la planificación. La UI está concentrada en una persona: se propone que Laura tome parte de ella.

| Persona | Foco | Tareas |
| :--- | :--- | :--- |
| **Marcelo** | `ms-payment`, `ms-plan` y checkout en `web-client` | T-03.1, T-03.2, T-03.5 |
| **Mario** | `api-gateway` | T-03.3 |
| **Sebastián** | `ms-profile` | T-03.6, T-03.7, T-03.9 |
| **Laura** | QA de integración y parte de la UI | T-03.8, T-03.10, T-03.11 |

---

## 📋 Sprint Backlog Propuesto (21 Puntos)

| ID | Historia de Usuario | Pts | Servicio Principal | Estado |
| :--- | :--- | :---: | :--- | :---: |
| **US-10** | **Cobro de suscripción**<br>El creador elige PRO o ENTERPRISE, paga en un checkout simulado y su plan cambia por el evento `payment.succeeded`. El upgrade gratuito deja de estar disponible. | 8 | `ms-payment`, `ms-plan`, `api-gateway`, `web-client` | `refined` |
| **US-11** | **Capacidades PRO**<br>Programar la visibilidad de un enlace, ocultar la marca y elegir templates premium, solo con el derecho correspondiente (`403` si no lo tiene). | 8 | `ms-profile`, `web-client` | `refined` |
| **US-12** | **Cascada reactiva de downgrade y aviso de pago vencido**<br>Al bajar a BASICO se restaura el perfil sin borrar datos; una suscripción `PAST_DUE` se muestra en el dashboard. | 5 | `ms-profile`, `web-client` | `refined` |

### Criterios de aceptación

**US-10**
- **Given** una cuenta BASICO autenticada, **When** elige PRO y completa el checkout simulado, **Then** `ms-payment` registra el pago `SUCCEEDED`, publica `payment.succeeded` y `GET /api/v1/plans/me` devuelve `tier = PRO` tras el evento.
- **Given** un checkout abierto, **When** el pago falla, **Then** una suscripción de plan pagado queda `PAST_DUE` conservando sus derechos, y una cuenta BASICO gratuita no se marca.
- **Given** un pago ya resuelto, **When** se repite la misma operación, **Then** no se duplica el evento (idempotencia).
- **Given** otra cuenta, **When** consulta ese pago, **Then** recibe `404` (anti-IDOR).
- **Given** el gateway, **When** llega una llamada a `/api/v1/payments/webhooks/*`, **Then** no es pública: el webhook solo es alcanzable desde la red interna.
- **Given** un cliente, **When** llama `POST /api/v1/plans/upgrade`, **Then** ya no puede subir a PRO sin pagar.

**US-11**
- **Given** un perfil de una cuenta PRO, **When** programa un enlace con `schedule_start` y `schedule_end`, **Then** el enlace solo se muestra en la fachada pública dentro de esa ventana.
- **Given** una cuenta BASICO, **When** intenta programar un enlace, ocultar la marca o elegir un template premium, **Then** recibe `403` (`LinkScheduleRejected`, `BrandingHideRejected`, `TemplateSelectionRejected`) y la UI abre el modal de upgrade contextual.
- **Given** una cuenta PRO, **When** oculta la marca, **Then** la fachada pública no muestra la marca de SymbioLink.

**US-12**
- **Given** un perfil con marca oculta, tema premium, enlaces programados y 8 enlaces activos, **When** la cuenta baja a BASICO, **Then** `hide_branding = false`, el tema pasa a `minimal`, se limpian las programaciones y quedan activos los 5 primeros por `sortOrder` sin borrar ninguno.
- **Given** una suscripción `PAST_DUE`, **When** el creador abre su dashboard, **Then** ve un aviso de pago vencido.

---

## 🛠️ Desglose de Tareas, Orden de Ejecución y Dependencias

```mermaid
flowchart TD
    subgraph Hito1 ["Hito 1 (Días 1-5): Cobro operable en el stack"]
        T1["T-03.1 ms-payment: mock-outcome, compose y base E2E"]
        T2["T-03.2 ms-plan: integrar consumidor de pagos"]
        T3["T-03.3 Gateway: ruta /payments y webhook interno"]
        T6["T-03.6 ms-profile: programación de enlaces"]
        T7["T-03.7 ms-profile: ocultar marca y templates premium"]
    end

    subgraph Hito2 ["Hito 2 (Días 6-11): UI, cascada y cierre del circuito"]
        T4["T-03.4 web-client: checkout y retorno"]
        T5["T-03.5 ms-plan: cerrar upgrade directo"]
        T8["T-03.8 web-client: UI de capacidades PRO"]
        T9["T-03.9 ms-profile: cascada de downgrade"]
        T10["T-03.10 web-client: aviso PAST_DUE"]
    end

    subgraph Hito3 ["Hito 3 (Días 12-14): E2E y Quality Gate"]
        T11["T-03.11 E2E del Sprint 03 y Quality Gate"]
    end

    T1 --> T3
    T2 --> T4
    T3 --> T4
    T4 --> T5
    T6 --> T8
    T7 --> T8
    T7 --> T9
    T2 --> T10
    T5 --> T11
    T8 --> T11
    T9 --> T11
    T10 --> T11
```

### Matriz Detallada de Tareas (T-03.1 a T-03.11)

| ID Tarea | Alcance y Entregables | Responsable | Pre-requisitos | Historia |
| :---: | :--- | :--- | :--- | :---: |
| **T-03.1** | **`ms-payment`:** `POST /api/v1/payments/{id}/mock-outcome` (autenticado, anti-IDOR, solo con pasarela `mock`); webhook que exige la firma exacta; servicio en `docker-compose` y base `symbiolink_payments_db` en el stack E2E. | **Marcelo** | Ninguno | US-10 |
| **T-03.2** | **`ms-plan`:** integrar el consumidor de `plan.payment-result.queue` (`payment.succeeded` aplica el plan pagado y reactiva; `payment.failed` deja `PAST_DUE` en planes pagados), con inbox idempotente y dead-letter. | **Marcelo** | Ninguno | US-10 |
| **T-03.3** | **`api-gateway`:** servicio `payment` (`MS_PAYMENT_URL`), ruta `/api/v1/payments/**` con JWT y test que garantiza que `/payments/webhooks/*` no es pública. | **Mario** | T-03.1 | US-10 |
| **T-03.4** | **`web-client`:** cliente de pagos; el botón de upgrade crea el checkout y redirige; página `/dashboard/payments/mock-checkout` (Pagar, Fallar, Cancelar); pantalla de retorno que reintenta `GET /plans/me` hasta ver el plan nuevo (consistencia eventual). | **Marcelo** | T-03.2, T-03.3 | US-10 |
| **T-03.5** | **`ms-plan`:** retirar o proteger `POST /api/v1/plans/upgrade` (ADR-016 §8); el downgrade se mantiene. | **Marcelo** | T-03.4 | US-10 |
| **T-03.6** | **`ms-profile`:** `PATCH /api/v1/profiles/:id/links/:linkId/schedule` (`ScheduleLink`) con derecho `scheduledLinks`, anti-IDOR y filtro de ventana en la lectura pública. | **Sebastián** | Ninguno | US-11 |
| **T-03.7** | **`ms-profile`:** `PATCH /api/v1/profiles/:id/branding` (`HideBranding`) con derecho `removeBranding`; `PATCH /api/v1/profiles/:id/template` valida `premiumTemplates`; el DTO público refleja la marca. | **Sebastián** | Ninguno | US-11 |
| **T-03.8** | **`web-client`:** UI de programación de enlaces, interruptor de marca y selector de templates premium, con el modal de upgrade contextual ya existente ante un `403`. | **Laura** | T-03.6, T-03.7 | US-11 |
| **T-03.9** | **`ms-profile`:** `AdjustProfilesToBasicPlan` en el listener de `entitlements.changed`: restaura la marca, resetea el tema premium a `minimal`, limpia programaciones y recorta a 5 enlaces activos por `sortOrder` sin borrar. | **Sebastián** | T-03.7 | US-12 |
| **T-03.10** | **`web-client`:** aviso de `PAST_DUE` en el dashboard y mensaje tras una cascada de downgrade. | **Laura** | T-03.2 | US-12 |
| **T-03.11** | **E2E y Quality Gate:** runner del Sprint 03 (registro, checkout, plan PRO, enlace programado, downgrade con cascada, camino de pago fallido con `PAST_DUE`); SonarQube Rating A y cero warnings en lo tocado. | **Todo el equipo** | Todas las anteriores | US-10, US-11, US-12 |

---

## 🚧 Riesgos y Dependencias

1. **Cierre del Sprint 02 sin fusionar.** El PR #46 está abierto; si algo de lo que declara Done no entra en `dev`, pasa a este sprint. *Mitigación:* se resta primero de US-12, la historia de menor valor de la meta. Conviene fusionar el #46 antes de empezar.
2. **ADR-016 sigue `proposed`.** US-10 depende de que el PO lo acepte. *Mitigación:* decidirlo en la planificación; sin aceptación, US-10 sale del sprint.
3. **Consistencia eventual del plan.** Entre el pago y el cambio de plan hay un intervalo (evento + consumidor). *Mitigación:* T-03.4 reintenta `GET /plans/me`, igual que el onboarding con los `409 *_NOT_READY`.
4. **Webhook con firma débil por diseño** (pasarela simulada). *Mitigación:* no se publica en el gateway (T-03.3); la confirmación desde el navegador usa `mock-outcome`, autenticado.
5. **Un solo evento sin cola detiene el relay.** El relay de `ms-payment` publica con `mandatory`: un `event_type` sin binding frena el lote. *Mitigación:* todo evento nuevo declara su binding en `infra/rabbitmq/definitions.json` en el mismo cambio.
6. **Frontend concentrado.** *Mitigación:* Laura toma T-03.8 y T-03.10.
7. **Carrera en la cascada de downgrade.** *Mitigación:* el recorte de enlaces usa el mismo bloqueo pesimista de cuotas del Sprint 02 (ADR-013).

---

## ❓ Decisiones del Product Owner

- [ ] Aprobar el Sprint Goal y el orden de las historias.
- [ ] Fijar el compromiso del sprint. Propuesta: 21 pts frente a un forecast de 18 (promedio de 10, 18 y 26 si se fusiona el PR #46). Para ajustarse al forecast, US-12 (5 pts) es la primera candidata a salir: quedarían 16 pts.
- [ ] Aceptar [[ADR-016-ms-payments-Servicio-Aparte-Checkout-Alojado-y-Webhook]] (cambia `proposed` a `accepted`).
- [ ] Periodo de gracia ante `PAST_DUE`: hoy la suscripción conserva sus derechos sin límite de tiempo.
- [ ] ¿`ENTERPRISE` se contrata por checkout o con contacto comercial? ¿Mensual, anual o ambos?
- [ ] Retirar `POST /api/v1/plans/upgrade` en este sprint (T-03.5).

---

## 📅 Registro Diario de Actividades

- **2026-11-13:** Borrador de planificación del Sprint 03 a partir del estado de `dev`, las decisiones del Sprint 02 y el cierre propuesto en el PR #46.

## 🔍 Review
- **Incremento:** Pendiente de desarrollo.
- **Feedback:** Pendiente de sesión de review.
- **Cambios propuestos al backlog:** Pendiente.

## 🔁 Retrospectiva
- **Funcionó:** Pendiente.
- **Dolió:** Pendiente.
- **Acciones (máx. 3, con responsable):** Pendiente (revisar las acciones heredadas del Sprint 02).

---

## 🔗 Navegación
- [[Product-Backlog]] · [[MOC-SymbioLink]] · [[Sprint-02-fachada-publica-perfil-y-analitica]] · [[Fase-3-Gestion-de-Enlaces-y-Programacion]] · [[Fase-4-Planes-y-Cuotas-Multi-Perfil]] · [[Sprints.base]]
