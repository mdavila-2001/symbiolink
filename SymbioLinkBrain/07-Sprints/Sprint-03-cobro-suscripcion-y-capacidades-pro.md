---
title: "Sprint 03: Cobro de Suscripción y Capacidades PRO"
type: sprint
status: done
sprint: 3
goal: "Un creador gestiona sus enlaces reales desde el panel y los ve en su página pública, pasa a PRO pagando (checkout simulado, el plan cambia por evento) y usa lo que PRO habilita (enlaces programados, ocultar marca y templates premium)."
start: 2026-11-30
end: 2026-12-13
committed_points: 21
done_points: 21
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
updated: 2026-11-17
related:
  - "[[Product-Backlog]]"
  - "[[MOC-SymbioLink]]"
  - "[[Sprint-02-fachada-publica-perfil-y-analitica]]"
  - "[[Fase-3-Gestion-de-Enlaces-y-Programacion]]"
  - "[[Fase-4-Planes-y-Cuotas-Multi-Perfil]]"
  - "[[Fase-5-Visita-Publica-SSR-y-Analiticas]]"
  - "[[ADR-016-ms-payments-Servicio-Aparte-Checkout-Alojado-y-Webhook]]"
  - "[[ADR-013-ms-profile-Identidad-por-Cabecera-y-Cuota-No-Lista]]"
  - "[[Catalogo-Contratos-Endpoints-REST]]"
  - "[[Catalogo-Eventos-AMQP-RabbitMQ]]"
  - "[[Estado-ms-payment-Scaffold-Gradle]]"
  - "[[Sprints.base]]"
---

# 🏃 Sprint 03: Cobro de Suscripción y Capacidades PRO

> [!IMPORTANT]
> **Sprint Goal Oficial:** Un creador gestiona sus enlaces reales desde el panel y los ve en su página pública, pasa a PRO pagando (checkout simulado, el plan cambia por evento) y usa lo que PRO habilita (enlaces programados, ocultar marca y templates premium).
>
> **Estado:** `status: done` (21/21 pts, cerrado el 2026-11-17). El Product Owner aprobó el Sprint Goal, el compromiso de **21 pts**, [[ADR-016-ms-payments-Servicio-Aparte-Checkout-Alojado-y-Webhook]] (`accepted`) y las decisiones comerciales del Sprint 03 el **2026-11-15**. Todo el incremento está fusionado en `dev` (PR #50 a #62) y `US-10`, `US-11` y `US-13` pasan a `done` en el [[Product-Backlog]].

---

## 📍 Estado de entrada (a 2026-11-13)

- **Sprint 02** (16 a 29 nov, 26 pts comprometidos, [[Sprint-02-fachada-publica-perfil-y-analitica]]): cerrado en `dev` con 26/26 pts (US-06 a US-09 `done`) tras fusionar el PR #46 el 2026-11-13. Queda la deuda **DT-01** (ingesta de visitas síncrona en `ms-analytics`), registrada en [[Product-Backlog]] a cargo de Mario.
- **Historial de velocidad:** hay 3 sprints cerrados (10, 18 y 26 pts) y el forecast, el promedio de los 3, es **18 pts**. El compromiso propuesto (21 pts) lo supera en 3 pts.
- **Cobro ([[ADR-016-ms-payments-Servicio-Aparte-Checkout-Alojado-y-Webhook]], `proposed`):**
  - En `dev` (PR #44): servicio `ms-payment` con checkout idempotente, consulta con anti-IDOR, webhook de la pasarela simulada, expiración de pendientes y outbox con relay a RabbitMQ (`payment.succeeded` / `payment.failed`) hacia `plan.payment-result.queue` ([[Catalogo-Eventos-AMQP-RabbitMQ]]).
  - Rama `feat/ms-plan-payment-consumer` (subida, sin PR): consumidor en `ms-plan` que aplica el plan pagado y deja `PAST_DUE` ante un cobro fallido.
  - Pendiente de integrar: endpoint `mock-outcome`, servicio en `docker-compose` y base de pagos en el stack E2E. Estado técnico en [[Estado-ms-payment-Scaffold-Gradle]].
- **Hoy `POST /api/v1/plans/upgrade` cambia a PRO sin cobrar** (ADR-016 §8): es la brecha que este sprint cierra.
- **Web-client sin conectar a `ms-profile` (verificado en `dev` el 2026-11-14):** ningún componente ni servicio inyecta `LinksApiClient`, así que el editor de `/dashboard/links` trabaja sobre signals locales; la página `/:username` resuelve el perfil con `WorkspaceFacadeService.resolvePublicProfileByUsername` y no llama a `GET /api/v1/public/profiles/:username`. El backend de ambos ya está en `dev` (US-07). Es la brecha que cierra **US-13**.
- **Decisión previa del PO (Sprint 02):** la programación de enlaces (`PATCH /links/:id/schedule`) y `HideBranding` se entregan en este sprint.

---

## 👥 Dinámica de Equipo (distribución sugerida)

La distribución respeta los dominios del Sprint 02 y se ajusta en la planificación. La UI está concentrada en una persona: se propone que Laura tome parte de ella.

| Persona | Foco | Tareas |
| :--- | :--- | :--- |
| **Marcelo** | `ms-payment`, `ms-plan` y checkout en `web-client` | T-03.1, T-03.2, T-03.4, T-03.5 |
| **Mario** | `api-gateway` | T-03.3 |
| **Sebastián** | `ms-profile` y fachada pública | T-03.6, T-03.7, T-03.13 |
| **Laura** | QA de integración y UI del panel | T-03.8, T-03.11, T-03.12 |

---

## 📋 Sprint Backlog Propuesto (21 Puntos)

| ID | Historia de Usuario | Pts | Servicio Principal | Estado |
| :--- | :--- | :---: | :--- | :---: |
| **US-10** | **Cobro de suscripción**<br>El creador elige PRO o ENTERPRISE, paga en un checkout simulado y su plan cambia por el evento `payment.succeeded`. El upgrade gratuito deja de estar disponible. | 8 | `ms-payment`, `ms-plan`, `api-gateway`, `web-client` | `in-review` |
| **US-11** | **Capacidades PRO**<br>Programar la visibilidad de un enlace, ocultar la marca y elegir templates premium, solo con el derecho correspondiente (`403` si no lo tiene). | 8 | `ms-profile`, `web-client` | `in-review` |
| **US-13** | **Panel y página pública con enlaces reales**<br>El editor de `/dashboard/links` guarda en `ms-profile` y la página `/:username` pinta el perfil y los enlaces reales en SSR. | 5 | `web-client`, `ms-profile` | `in-review` |

> [!NOTE]
> **Cambio de alcance (PO, 2026-11-14):** entra **US-13** (5 pts) y sale **US-12** (cascada de downgrade y aviso de pago vencido, 5 pts), que vuelve al [[Product-Backlog]] en `refined`. El total propuesto sigue en 21 pts.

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

**US-13**
- **Given** un creador autenticado con un perfil `ACTIVE`, **When** crea, edita, activa, desactiva, reordena o borra un enlace en `/dashboard/links`, **Then** el cambio se guarda en `ms-profile` y sigue ahí al recargar la página.
- **Given** una cuenta BASICO con 5 enlaces activos, **When** intenta activar otro, **Then** recibe el `403` de cuota de `ms-profile` y la UI abre el modal de upgrade contextual.
- **Given** un visitante sin sesión, **When** abre `/:username`, **Then** el SSR pinta el perfil y los enlaces activos devueltos por `GET /api/v1/public/profiles/:username`, con sus metadatos OpenGraph y JSON-LD.
- **Given** un `username` inexistente o un perfil suspendido, **When** se abre `/:username`, **Then** la página muestra el aviso correspondiente y no datos de demostración.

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
        T12["T-03.12 web-client: editor de enlaces contra ms-profile"]
        T13["T-03.13 web-client: página pública con datos reales"]
    end

    subgraph Hito2 ["Hito 2 (Días 6-11): UI y cierre del circuito"]
        T4["T-03.4 web-client: checkout y retorno"]
        T5["T-03.5 ms-plan: cerrar upgrade directo"]
        T8["T-03.8 web-client: UI de capacidades PRO"]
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
    T5 --> T11
    T12 --> T8
    T8 --> T11
    T12 --> T11
    T13 --> T11
```

### Matriz Detallada de Tareas

| ID Tarea | Alcance y Entregables | Responsable | Pre-requisitos | Historia |
| :---: | :--- | :--- | :--- | :---: |
| **T-03.1** | **`ms-payment`:** `POST /api/v1/payments/{id}/mock-outcome` (autenticado, anti-IDOR, solo con pasarela `mock`); webhook que exige la firma exacta; servicio en `docker-compose` y base `symbiolink_payments_db` en el stack E2E. | **Marcelo** | Ninguno | US-10 |
| **T-03.2** | **`ms-plan`:** integrar el consumidor de `plan.payment-result.queue` (`payment.succeeded` aplica el plan pagado y reactiva; `payment.failed` deja `PAST_DUE` en planes pagados), con inbox idempotente y dead-letter. | **Marcelo** | Ninguno | US-10 |
| **T-03.3** | **`api-gateway`:** servicio `payment` (`MS_PAYMENT_URL`), ruta `/api/v1/payments/**` con JWT y test que garantiza que `/payments/webhooks/*` no es pública. | **Mario** | T-03.1 | US-10 |
| **T-03.4** | **`web-client`:** cliente de pagos; el botón de upgrade crea el checkout y redirige; página `/dashboard/payments/mock-checkout` (Pagar, Fallar, Cancelar); pantalla de retorno que reintenta `GET /plans/me` hasta ver el plan nuevo (consistencia eventual). | **Marcelo** | T-03.2, T-03.3 | US-10 |
| **T-03.5** | **`ms-plan`:** retirar o proteger `POST /api/v1/plans/upgrade` (ADR-016 §8); el downgrade se mantiene. | **Marcelo** | T-03.4 | US-10 |
| **T-03.6** | **`ms-profile`:** `PATCH /api/v1/profiles/:id/links/:linkId/schedule` (`ScheduleLink`) con derecho `scheduledLinks`, anti-IDOR y filtro de ventana en la lectura pública. | **Sebastián** | Ninguno | US-11 |
| **T-03.7** | **`ms-profile`:** `PATCH /api/v1/profiles/:id/branding` (`HideBranding`) con derecho `removeBranding`; `PATCH /api/v1/profiles/:id/template` valida `premiumTemplates`; el DTO público refleja la marca. | **Sebastián** | Ninguno | US-11 |
| **T-03.8** | **`web-client`:** UI de programación de enlaces, interruptor de marca y selector de templates premium, con el modal de upgrade contextual ya existente ante un `403`. | **Laura** | T-03.6, T-03.7, T-03.12 | US-11 |
| **T-03.11** | **E2E y Quality Gate:** runner del Sprint 03 (registro, enlace creado en el panel y visible en `/:username`, checkout, plan PRO, enlace programado, camino de pago fallido con `PAST_DUE`); SonarQube Rating A y cero warnings en lo tocado. | **Todo el equipo** | Todas las anteriores | US-10, US-11, US-13 |
| **T-03.12** | **`web-client`:** conectar el editor de `/dashboard/links` a `LinksApiClient` (listar, crear, editar, activar, desactivar, reordenar y borrar) desde `WorkspaceFacadeService`, con los estados `LOADING`, `EMPTY`, `ERROR` y `QUOTA_LOCKED_403`; retirar los enlaces de demostración del flujo autenticado. | **Laura** | Ninguno | US-13 |
| **T-03.13** | **`web-client`:** la página `/:username` lee `GET /api/v1/public/profiles/:username` en SSR (a través del proxy `/api`), sin repetir la petición al hidratar; `404` muestra el aviso de perfil no disponible; el beacon de visita usa el `profileId` real. | **Sebastián** | Ninguno | US-13 |

---

## 🚧 Riesgos y Dependencias

1. **Deuda DT-01 del Sprint 02.** La ingesta de visitas sigue síncrona. *Mitigación:* Mario la paga en este sprint si el PO la prioriza; si desplaza capacidad, el PO decide qué historia cede.
2. **ADR-016 aceptado por el PO (2026-11-15).** Ya pasa a `accepted`; se mantiene dentro de la meta que US-10 cierra `POST /api/v1/plans/upgrade` para clientes externos en T-03.5.
3. **Consistencia eventual del plan.** Entre el pago y el cambio de plan hay un intervalo (evento + consumidor). *Mitigación:* T-03.4 reintenta `GET /plans/me`, igual que el onboarding con los `409 *_NOT_READY`.
4. **Webhook con firma débil por diseño** (pasarela simulada). *Mitigación:* no se publica en el gateway (T-03.3); la confirmación desde el navegador usa `mock-outcome`, autenticado.
5. **Un solo evento sin cola detiene el relay.** El relay de `ms-payment` publica con `mandatory`: un `event_type` sin binding frena el lote. *Mitigación:* todo evento nuevo declara su binding en `infra/rabbitmq/definitions.json` en el mismo cambio.
6. **Frontend concentrado.** US-13 suma dos tareas de UI. *Mitigación:* Laura toma T-03.8 y T-03.12 y Sebastián T-03.13; T-03.12 va primero porque T-03.8 se apoya en el editor real.
7. **Downgrade temporal sin cascada completa ni cancelación a fin de ciclo.** Con US-11 dentro y US-12 fuera, la expiración automática tras 7 días en `PAST_DUE`, la conservación de beneficios pagados hasta fin de período en cancelación normal y la cascada completa sobre marca/template/schedules quedan diferidas al Sprint 04 ([[Product-Backlog]], `US-12` + `US-17`), mientras `POST /api/v1/plans/downgrade` sigue manteniendo el recorte de enlaces de `ms-profile`.

---

## ❓ Decisiones del Product Owner

- [x] Aprobar el Sprint Goal y el orden de las historias (PO, 2026-11-15).
- [x] Fijar el compromiso del sprint: **21 pts** (`US-10`, `US-11` y `US-13`) frente a un forecast de 18 (PO, 2026-11-15).
- [x] **US-13 entra con 5 pts y US-12 sale** del sprint y vuelve al backlog (PO, 2026-11-14).
- [x] Aceptar [[ADR-016-ms-payments-Servicio-Aparte-Checkout-Alojado-y-Webhook]] (`status: accepted`, PO, 2026-11-15).
- [x] **Periodo de gracia ante `PAST_DUE`:** **7 días** conservando derechos pagados antes de degradar a `BASICO` *(ejecución automática y aviso en dashboard planificados en Sprint 04 / `US-12`)* (PO, 2026-11-15).
- [x] **`ENTERPRISE` y periodicidad:** contratación por **checkout directo (self-serve)** y únicamente **mensual (`MONTHLY`)** por el momento (PO, 2026-11-15).
- [x] **Retirar/proteger `POST /api/v1/plans/upgrade` para clientes externos en T-03.5** (PO, 2026-11-15).
- [x] **Política de cancelación vs. reembolsos (`Sprint 04`):** cancelación voluntaria sin devolución mantiene beneficios hasta fin de ciclo ya pagado; solicitud explícita de reembolso devuelve **100 % si ≤ 2 días (configurable)** o **prorrateado por días usados si > 2 días**, regresando a `BASICO` (`US-17` en [[Product-Backlog]]) (PO, 2026-11-15).

---

## 📅 Registro Diario de Actividades

- **2026-11-13:** Borrador de planificación del Sprint 03 a partir del estado de `dev`, las decisiones del Sprint 02 y el cierre del Sprint 02 fusionado en el PR #46.
- **2026-11-14:** Cambio de alcance decidido por el PO: entra US-13 (panel y página pública con enlaces reales, 5 pts) y sale US-12. Se añaden T-03.12 y T-03.13, se retiran T-03.9 y T-03.10 y se ajusta el Sprint Goal propuesto.
- **2026-11-15:** El PO aprueba Sprint 03 (`21 pts`: US-10, US-11, US-13) y acepta ADR-016 con sus decisiones comerciales (`PAST_DUE` 7 días, `ENTERPRISE` checkout mensual, cancelación a fin de ciclo sin devolución y reembolsos ≤ 2 días 100 % / > 2 días prorrateado diferidos a Sprint 04). Inicia la implementación ordenada por ramas hacia `dev`.
- **2026-11-17 (cierre formal):** reconciliación del vault tras fusionar los PR #50 a #62 en `dev`: `status: done`, `done_points: 21`, evidencia de verificación en Review y estados del [[Product-Backlog]] actualizados.
- **2026-11-15 (cierre de implementación en PRs):** Se publican en orden de merge los PRs de las tareas `T-03.1` a `T-03.13` (PR #50 documentación y contratos; PR #51 `ms-payment` + `api-gateway`; PR #52 `ms-plan`; PR #53 `ms-profile`; PR #54 `web-client` enlaces reales y SSR; PR #55 `web-client` checkout mensual y UI PRO; y PR de cierre con runner `infra/scripts/verify-sprint-03-e2e.mjs` y `apps/symbiolink-web-client/e2e/sprint-03-billing-pro.e2e.spec.ts`).

## 🔍 Review
- **Incremento (fusionado en `dev` el 2026-11-16, PR #50 a #56):**
  - `T-03.1`, `T-03.3` (**PR #51**): `POST /api/v1/payments/{id}/mock-outcome`, firma webhook exacta, compose + `symbiolink_payments_db`, ruta gateway `/api/v1/payments/**` con webhook excluido (`404`).
  - `T-03.2`, `T-03.5` (**PR #52**): consumidor `plan.payment-result.queue` con inbox idempotente, estado `PAST_DUE`, cierre de `POST /api/v1/plans/upgrade` (`403 ERR_DIRECT_UPGRADE_DISABLED_403`).
  - `T-03.6`, `T-03.7` (**PR #53**): `PATCH /links/:linkId/schedule` con filtro por ventana horaria pública, `PATCH /branding` y `PATCH /template` con verificación de derechos `403`.
  - `T-03.12`, `T-03.13` (**PR #54**): editor real en `/dashboard/links` conectado a `LinksApiClient` sin nodos demo autenticados y lectura SSR + `TransferState` de `GET /api/v1/public/profiles/:username`.
  - `T-03.4`, `T-03.8` (**PR #55**): checkout mensual (`PRO` / `ENTERPRISE`), pantalla `/dashboard/payments/mock-checkout`, conciliación de retorno con polling sobre `GET /api/v1/plans/me` tras `SUCCEEDED`, programación inline, interruptor de marca y modal `403` contextual.
  - `T-03.11` (**PR #56**): `infra/scripts/verify-sprint-03-e2e.mjs`, tests unitarios `sprint-03-e2e-flow.test.mjs`, spec Playwright `sprint-03-billing-pro.e2e.spec.ts` y cierre documental.
- **Verificación ejecutada:** Todas las suites unitarias/integración sin Docker de Java, Python, NestJS, Angular (`Vitest` + build SSR/browser + `tsc`), `node --test infra/scripts/*.test.mjs` (`63/63`) y `check-infra-guardrails.mjs` (`11/11`) pasaron en verde. Además, sobre un stack en vivo en contenedores `wslc` (`postgres:16`, `redis:7.4`, `rabbitmq:3.13`, `ms-identity`, `ms-profile`, `ms-payment`, `ms-plan` + consumers/relay, `api-gateway` y `web-client` SSR) pasaron en verde `verify-sprint-03-e2e.mjs --skip-docker-evidence` (`7/7` pasos API, `0` fallos), inspección directa `rabbitmqctl list_queues -p /symbiolink` (`plan.payment-result.queue` y `profile.entitlements-changed.queue` en `0` mensajes con `1` consumidor y `symbiolink.dead-letter.queue` en `0`) y `playwright test e2e/sprint-03-billing-pro.e2e.spec.ts` (`4/4` en Chrome). El E2E vivo detectó y permitió corregir en PR #55 la ventana de consistencia eventual entre `GET /api/v1/payments/:id` (`SUCCEEDED`) y `GET /api/v1/plans/me`.
- **Correcciones posteriores al merge (2026-11-16):** PR #57 a #59 (cliente de pagos y controles PRO, suite E2E del Sprint 03 y runner del Sprint 01 que esperaba el upgrade directo ya retirado), PR #60 (la prueba de navegador de onboarding del Sprint 01 sigue ahora el checkout simulado) y PR #62 (retiro de la llamada al upgrade directo en el web-client).
- **Verificación de cierre (2026-11-17, `dev` en `a3e1281`, stack Compose local):**

| Verificación | Resultado |
| :--- | :--- |
| `node infra/scripts/check-infra-guardrails.mjs` | `11` verificaciones, `0` problemas |
| `node --test infra/scripts/*.test.mjs` | `63/63` |
| `verify-sprint-03-e2e.mjs` | `8/8` pasos (checkout `SUCCEEDED`, `PAST_DUE` conserva PRO, capacidades `403` en `BASICO`, cola de pagos drenada y DLQ en `0`) |
| `verify-sprint-01-e2e.mjs` / `verify-sprint-02-e2e.mjs` | `10/10` y `19/19` (sin regresión) |
| `ms-plan` / `ms-identity` / `ms-profile` / `ms-payment` | `193`, `135`, `125` y `53` pruebas en verde; `mypy --strict` limpio en `ms-plan` |
| `api-gateway` / `ms-template` / `ms-analytics` / `web-client` | `111`, `50`, `31` y `677` pruebas en verde |
| Playwright (Chrome) | `8/9`: la única falla era la prueba de onboarding del Sprint 01, corregida en el PR #60 |

  La medición de SonarQube de este sprint quedó registrada junto con la del Sprint 04: `9/9` servicios en `QG=OK` y Rating `A/A/A` (ver [[Sprint-04-ciclo-de-vida-de-suscripcion-y-administracion]]).
- **Cambios propuestos al backlog:** `US-12` (expiración automática `PAST_DUE` a los 7 días, aviso en dashboard, cancelación a fin de ciclo y cascada) y `US-17` (reembolsos ≤ 2 días / prorrateo) se entregaron en el [[Sprint-04-ciclo-de-vida-de-suscripcion-y-administracion|Sprint 04]].

## 🔁 Retrospectiva
- **Funcionó:** Dividir el sprint en PRs por microservicio y capa (documentación/contratos -> backend -> frontend real -> checkout UI -> E2E) redujo el riesgo de conflictos, y la corrida E2E real sobre `wslc` detectó antes del merge un bug real de sincronía eventual en el retorno del checkout.
- **Dolió:** Los dos saltos asíncronos AMQP (`ms-payment -> ms-plan -> ms-profile`) requieren reintento explícito tanto en frontend tras `SUCCEEDED` como en las aserciones E2E de capacidades PRO en `ms-profile`.
- **Acciones (máx. 3, con responsable):**
  1. ~~**Todo el equipo:** Fusionar PRs `#50 -> #56` en el orden recomendado hacia `dev` y actualizar `status` e historias de `in-review` a `done`.~~ Cumplida: los PR #50 a #56 se fusionaron el 2026-11-16 y el estado de las historias se reconcilió el 2026-11-17.
  2. ~~**Marcelo / Mario:** Priorizar `US-12` y `US-17` en el arranque del Sprint 04 sobre la base ya contratada en `ADR-016` y [[Product-Backlog]].~~ Cumplida: ambas historias se entregaron en el Sprint 04.

---

## 🔗 Navegación
- [[Product-Backlog]] · [[MOC-SymbioLink]] · [[Sprint-02-fachada-publica-perfil-y-analitica]] · [[Fase-3-Gestion-de-Enlaces-y-Programacion]] · [[Fase-4-Planes-y-Cuotas-Multi-Perfil]] · [[Fase-5-Visita-Publica-SSR-y-Analiticas]] · [[Sprints.base]]
