---
title: "Sprint 05: Personalización, Estadísticas y Cierre del Proyecto"
type: sprint
status: done
sprint: 5
goal: "Un creador personaliza su página desde el panel (foto, descripción, redes sociales y template del catálogo) y mide sus visitas y clics por período, el administrador ajusta límites de planes (T-04.11), y el proyecto queda verificado de punta a punta frente a los 13 requisitos del enunciado."
start: 2026-12-28
end: 2027-01-10
committed_points: 22
done_points: 22
tags:
  - project/sprint-05
  - service/ms-profile
  - service/ms-analytics
  - service/ms-media
  - service/ms-template
  - gateway/routing
  - frontend/angular
aliases:
  - "Sprint 5"
  - "Sprint 05"
  - "Sprint 05: Personalización y Cierre"
date: 2026-11-16
updated: 2026-11-18
related:
  - "[[Product-Backlog]]"
  - "[[MOC-SymbioLink]]"
  - "[[Sprint-04-ciclo-de-vida-de-suscripcion-y-administracion]]"
  - "[[Avance-Proyecto-01-Plataforma-Enlaces-Personales]]"
  - "[[Fase-2-Personalizacion-Perfil-y-Bloques]]"
  - "[[Fase-5-Visita-Publica-SSR-y-Analiticas]]"
  - "[[ADR-015-ms-template-Arquitectura-Hexagonal-y-Outbox]]"
  - "[[ADR-013-ms-profile-Identidad-por-Cabecera-y-Cuota-No-Lista]]"
  - "[[ADR-014-Integracion-E2E-Proxy-SSR-ms-profile-en-Compose-y-Postgres-Desechable]]"
  - "[[Catalogo-Contratos-Endpoints-REST]]"
  - "[[Catalogo-Eventos-AMQP-RabbitMQ]]"
  - "[[Catalogo-Templates-MongoDB-JsonSchema]]"
  - "[[Seguridad-Zero-Trust-y-Anti-IDOR]]"
  - "[[Sprints.base]]"
---

# 🏃 Sprint 05: Personalización, Estadísticas y Cierre del Proyecto

> [!IMPORTANT] Sprint Completado (`status: completed` · `22/22 pts` + `T-04.11`)
> Sprint ejecutado y cerrado el **2026-11-17** sobre `dev` actualizado tras [[Sprint-04-ciclo-de-vida-de-suscripcion-y-administracion|PR #63]] y `PR #65` (que acreditó `US-16` en Sprint 04 sin sumar puntos aparte por `T-04.11`, dejando el compromiso neto del Sprint 05 en **22/22 pts** más la ejecución completa de `T-04.11`).
> **Sprint Goal Oficial (Cumplido):** Un creador personaliza su página desde el panel (foto, descripción, redes sociales y template del catálogo) y mide sus visitas y clics por período, el administrador ajusta límites de planes (`T-04.11`), y el proyecto queda verificado de punta a punta frente a los 13 requisitos del enunciado.

---

## 📍 Estado de entrada (verificado en `dev` el 2026-11-17, commit `e15f047`)

> [!NOTE]
> Sprint 04 (`PR #63`) y el spec de navegador del Sprint 02 (`PR #64`, `sprint-02-public-facade.e2e.spec.ts`) ya están fusionados en `dev`. En `ms-profile` ya opera el consumer idempotente de `profile.template-policy.queue` (`template.deactivated` y `template.policy.changed`), pero la selección de templates sigue validando contra `FREE_THEME_IDS` hasta completar `T-05.2`.

- **`web-client`:** el panel ya gestiona enlaces, plan, checkout, cancelación, reembolso, marca, `/admin` (Niveles en solo lectura) y selección básica de template. **Faltan clientes y vistas UI** para detalles/avatar, redes sociales, catálogo dinámico de templates, edición de límites en `/admin` (`T-04.11`) y estadísticas por período. `ThemeEngineService` aún usa catálogo local de 4 temas.
- **`ms-plan`:** pendiente implementar `PATCH /api/v1/admin/plans/:tier/limits` (`T-04.11`).
- **`ms-profile`:** ya existen `PATCH /api/v1/profiles/:id/details`, `…/avatar` y `…/template`. **No existe `PUT /api/v1/profiles/:id/social-links`**, que sí figura en el [[Catalogo-Contratos-Endpoints-REST|catálogo]], y la vista pública no expone redes ni bloques. La validación de templates premium usa una lista fija (`FREE_THEME_IDS = Set.of("minimal", "dark")`) en lugar de consultar una proyección alimentada por `template.policy.changed`.
- **`ms-template`:** publica `template.policy.changed` con `{ templateId, isPremium, active, version }` por Outbox; `GET /api/v1/templates` y `/:code` existen, pero **no son rutas públicas del gateway** (solo se pueden consultar con sesión).
- **`ms-media`:** `POST /api/v1/media/upload` operativo (magic numbers, SHA-256, WebP, MinIO).
- **`ms-analytics`:** `GET /api/v1/analytics/profiles/:id/dashboard` devuelve visitas y clics de **hoy y totales**, sin filtro de fechas. La estructura es plana (controlador, servicio con SQL y consumer en la raíz de `src/`). `unique_visitors` no se escribe y la ingesta de visitas es síncrona (**DT-01**).
- **Documentación:** la nota [[Avance-Proyecto-01-Plataforma-Enlaces-Personales|de avance]] describe una brecha que ya se cerró en parte y debe reescribirse como matriz final de cumplimiento (`T-05.13`).

---

## 📋 Sprint Backlog Comprometido

| ID | Historia | Pts | Servicios | Estado |
| :--- | :--- | :---: | :--- | :---: |
| **US-14** | Estadísticas de visitas y clics por período (`7`/`30`/hasta `90` días UTC), con los enlaces más usados | 5 | `ms-analytics`, `web-client` | `done` |
| **US-15a** | Editar nombre, descripción y foto de perfil desde el panel | 3 | `web-client` (usa `ms-profile` y `ms-media`) | `done` |
| **US-15b** | Catálogo de templates de `ms-template` con vista previa, y premium validado por política | 5 | `ms-profile`, `api-gateway`, `web-client` | `done` |
| **US-15c** | Redes sociales del perfil (`max 8`, `https://`, catálogo permitido), visibles en la página pública | 5 | `ms-profile`, `web-client` | `done` |
| **T-04.11** *(heredada Sprint 04 · US-16)* | `PATCH /api/v1/admin/plans/:tier/limits` en `ms-plan` + edición en pestaña Niveles de `/admin` (`web-client`) | 0 *(en `US-16` Sprint 04)* | `ms-plan`, `web-client` | `done` |
| **Cierre** | Capas de `ms-analytics` (`T-05.9`), deuda menor (`T-05.10`), E2E (`T-05.11`), Quality Gate (`T-05.12`) y defensa (`T-05.13`) | 4 | transversal | `done` |

Total cerrado: **22/22 pts** (`US-14` 5 + `US-15a` 3 + `US-15b` 5 + `US-15c` 5 + `Cierre` 4) más cierre técnico de `T-04.11` (sus story points quedaron acreditados dentro de `US-16` en el Sprint 04 según decisión del PO en `PR #65`). Forecast de referencia: **22 pts**.

> [!NOTE] US-15 dividida
> El backlog trae US-15 como una historia (≈ 8 pts). Al descomponerla, **redes sociales** necesita un contrato que el catálogo documenta (`PUT …/social-links`) pero que no está implementado, y el catálogo de templates exige tocar el gateway. Por eso se propone partirla en tres, como se hizo con US-07 y US-09. Cada porción cierra una parte distinta de la fila 3 y la fila 11 del enunciado.

> [!TIP] Fuera del compromiso
> **DT-01** (ingesta de visitas por cola, 4 pts) y las subtareas **marcadas como opcionales** (T-05.S1 y T-05.S2) entran solo si hay capacidad. Ninguna cierra un requisito del enunciado.

### Criterios de aceptación de las historias

**US-14**
- **Dado** un perfil propio, **cuando** el creador abre las estadísticas y elige un período, **entonces** ve las visitas y los clics por día de ese rango y los enlaces ordenados por clics.
- **Dado** un perfil ajeno, **cuando** se consultan sus estadísticas, **entonces** `403`.
- **Dado** un perfil sin actividad, **cuando** se abre la vista, **entonces** muestra el estado vacío y no un error.

**US-15a**
- **Dado** un creador autenticado, **cuando** cambia nombre y descripción, **entonces** se guardan y la página pública los refleja.
- **Dado** una imagen válida, **cuando** la sube como foto, **entonces** se convierte a WebP, se guarda y la página pública la muestra; una imagen inválida muestra el error sin cambiar nada.

**US-15b**
- **Dado** el catálogo de `ms-template`, **cuando** el creador abre el selector, **entonces** ve los templates activos con vista previa y los premium marcados como tales.
- **Dado** una cuenta `BASICO`, **cuando** elige un template premium, **entonces** recibe `403` y se abre el modal de upgrade.
- **Dado** un administrador que marca un template como premium o lo desactiva, **cuando** llega el evento, **entonces** la validación de `ms-profile` lo refleja sin tocar el código.

**US-15c**
- **Dado** un creador, **cuando** guarda sus redes sociales, **entonces** aparecen en su página pública en el orden elegido.
- **Dado** una URL de red inválida o un destino no permitido, **cuando** se guarda, **entonces** `422` y nada cambia.

---

## 🧱 Definition of Done base (aplica a **todas** las subtareas)

> [!IMPORTANT]
> Igual que en el [[Sprint-04-ciclo-de-vida-de-suscripcion-y-administracion|Sprint 04]], más la sección 6 de `AGENTS.md`:
> - [x] Funciones <= 20 líneas, complejidad cognitiva <= 8, máximo 3 parámetros y sin argumentos booleanos.
> - [x] Sin `null`/`None`, sin `catch` vacíos y sin magic numbers ni cadenas repetidas (SonarQube S1192).
> - [x] Errores RFC 9457 con `code` estable; anti-IDOR `(id, accountId)` en toda lectura y mutación de una cuenta.
> - [x] Tests unitarios F.I.R.S.T. en verde y 0 warnings de linter; tests de integración contra el DDL real donde haya SQL.
> - [x] Contratos y eventos registrados en los catálogos **antes** de implementarlos; todo evento nuevo con su binding en `definitions.json` en el mismo cambio.
> - [x] `node infra/scripts/check-infra-guardrails.mjs` en verde.
> - [x] Nota del vault actualizada y enlazada a [[MOC-SymbioLink]].

---

## 🛠️ Hitos, Subtareas y Dependencias

```mermaid
flowchart TD
    subgraph H1 ["Hito 1 (Días 1-5): Backend y contratos"]
        T0["T-04.11 ms-plan: editar límites por nivel"]
        T1["T-05.1 ms-analytics: consulta por período"]
        T2["T-05.2 ms-profile: política de templates"]
        T3["T-05.3 ms-profile: redes sociales"]
        T4["T-05.4 gateway: catálogo público"]
    end
    subgraph H2 ["Hito 2 (Días 4-10): Panel y fachada"]
        T5["T-05.5 web: estadísticas"]
        T6["T-05.6 web: detalles y foto"]
        T7["T-05.7 web: catálogo de templates"]
        T8["T-05.8 web: redes sociales"]
    end
    subgraph H3 ["Hito 3 (Días 9-14): Cierre"]
        T9["T-05.9 ms-analytics: capas"]
        T10["T-05.10 Deuda menor"]
        T11["T-05.11 E2E del Sprint 05"]
        T12["T-05.12 Quality Gate"]
        T13["T-05.13 Matriz de cumplimiento y defensa"]
    end
    T1 --> T5
    T2 --> T7
    T3 --> T8
    T4 --> T7
    T0 --> T11
    T1 --> T9
    T5 --> T11
    T6 --> T11
    T7 --> T11
    T8 --> T11
    T9 --> T12
    T10 --> T12
    T11 --> T12
    T12 --> T13
```

> [!NOTE]
> "Responsable sugerido" respeta los dominios de los sprints anteriores y se confirma en el planning. Con la UI repartida entre Marcelo y Laura, las cuatro subtareas de `web-client` (T-05.5 a T-05.8) son las más fáciles de paralelizar.

---

### 📍 Hito 1 (Días 1-5): Backend y contratos

#### T-04.11 *(heredada Sprint 04)* · `ms-plan` + `web-client`: editar límites de nivel por administrador (`US-16`; sin puntos propios: sus 2 pts ya están acreditados dentro de `US-16` en el Sprint 04)
**Responsable sugerido:** Marcelo / Laura · **Depende de:** nada (contrato ya documentado en [[Catalogo-Contratos-Endpoints-REST]])

**Alcance:** implementar `PATCH /api/v1/admin/plans/:tier/limits` en `ms-plan` (`ROLE_ADMIN` vía `X-User-Role`) para actualizar `maxProfiles` y `maxActiveLinks` del nivel indicado, emitir `plan.entitlements.changed` por Outbox en lotes acotados para todas las suscripciones del tier afectadas (auditando sin datos personales), y habilitar la edición en `AdminPlansTabComponent` (`/admin` → Niveles) en `web-client`.

**Criterios de aceptación**
- **Dado** un `ROLE_ADMIN`, **cuando** llama `PATCH /api/v1/admin/plans/:tier/limits` con límites válidos (`maxProfiles >= 1` y `maxActiveLinks >= 1` o `-1`), **entonces** responde `200`, actualiza el tier y emite `plan.entitlements.changed` en Outbox por lotes para las cuentas del nivel.
- **Dado** un valor inválido (`maxProfiles <= 0` o `maxActiveLinks == 0` o `< -1`), **entonces** `422`.
- **Dado** un tier inexistente, **entonces** `404`.
- **Dado** un usuario `ROLE_USER`, **entonces** `403` (en gateway y en `ms-plan`).
- **Dado** la pestaña **Niveles** en `/admin`, **cuando** el administrador edita y guarda límites, **entonces** la tabla refleja el valor guardado y muestra confirmación o error RFC 9457.

**Definition of Done**
- [x] Dominio de `ms-plan` puro (`mypy --strict` 0 errores) y eventos por lotes sin una transacción gigante única.
- [x] Tests de integración contra DDL real (`plan_core`), Outbox y volumen representativo de cuentas.
- [x] Auditoría estructurada (quién/tier/valores previos y nuevos, sin emails ni PII).
- [x] Edición habilitada en `AdminPlansTabComponent` (`OnPush` + Signals) con tests Vitest en verde.

#### T-05.1 · `ms-analytics`: consulta por período (`US-14`)
**Responsable sugerido:** Mario · **Depende de:** nada

**Alcance:** ampliar `GET /api/v1/analytics/profiles/:id/dashboard` con `from` y `to` (fechas `YYYY-MM-DD`, opcionales; por defecto los últimos 7 días). La respuesta añade la serie diaria de visitas y clics y los enlaces ordenados por clics en el rango, leyendo de los rollups (`daily_profile_rollups`, `daily_link_rollups`) con sus índices por fecha, sin tocar las tablas crudas. Se mantiene la respuesta actual (hoy y totales) para no romper a quien ya la usa. Contrato ampliado en el catálogo **antes** de codificar.

**Criterios de aceptación**
- **Dado** un perfil con actividad en varios días, **cuando** se pide `from=2026-12-01&to=2026-12-07`, **entonces** la serie trae un punto por día del rango (con 0 donde no hubo actividad) y los totales suman solo ese rango.
- **Dado** `from` posterior a `to`, o un rango mayor a 90 días, o una fecha mal formada, **entonces** `422` con `ERR_VALIDATION_422`.
- **Dado** un perfil de otra cuenta, **entonces** `403 ERR_PROFILE_ACCESS_DENIED_403`; sin cabecera de cuenta, `401`.
- **Dado** el pedido sin parámetros, **entonces** devuelve los últimos 7 días y mantiene los campos actuales.
- **Dado** un perfil sin filas en el rango, **entonces** `200` con ceros, no `404`.

**Definition of Done**
- [x] Consulta O(rango) sobre los rollups, parametrizada (sin concatenar SQL) y con la fecha tratada en UTC de forma documentada.
- [x] Rango máximo y valor por defecto como constantes con nombre, no números mágicos.
- [x] Tests unitarios del servicio y de la validación, y de integración contra el DDL real (`05_symbiolink_analytics_db.sql`) con datos en días no consecutivos.
- [x] Catálogo de contratos actualizado; `lint` con 0 avisos y build sin errores.

#### T-05.2 · `ms-profile`: política de templates por evento (`US-15b`)
**Responsable sugerido:** Sebastián · **Depende de:** nada (se apoya en el consumer de `profile.template-policy.queue` del Sprint 04)

**Alcance:** reemplazar `FREE_THEME_IDS` por una **proyección local** de las políticas de template: tabla nueva en `profile_core` (propuesta: `template_policies` con `theme_id`, `is_premium`, `active`, `version`) alimentada por `template.policy.changed`, con inbox idempotente y descarte de versiones anteriores a la ya guardada. `SelectTemplate` consulta la proyección: un template premium exige el derecho `premiumTemplates`; uno inactivo o desconocido se rechaza. El tema `minimal` queda como respaldo permanente. DDL idempotente en `02_symbiolink_profile_db.sql`.

**Criterios de aceptación**
- **Dado** un template marcado premium en el catálogo, **cuando** una cuenta `BASICO` lo elige, **entonces** `403 TemplateSelectionRejected` y el perfil no cambia.
- **Dado** el mismo template tras un `template.policy.changed` con `isPremium: false`, **cuando** la misma cuenta lo elige, **entonces** `200`, sin desplegar código.
- **Dado** un template inactivo o inexistente, **cuando** se elige, **entonces** `422`.
- **Dado** dos eventos del mismo template fuera de orden, **cuando** se procesan, **entonces** prevalece el de `version` mayor.
- **Dado** una base sin proyección todavía poblada, **cuando** se elige `minimal`, **entonces** funciona (respaldo permanente).

**Definition of Done**
- [x] Sin lista de ids en el código; la regla vive en el dominio (`Entitlements` + política) sin Spring ni JPA (ArchUnit).
- [x] DDL idempotente probado sobre una base existente; rol DML con permisos mínimos sobre la tabla nueva.
- [x] Tests con Testcontainers (PostgreSQL y RabbitMQ), incluido el orden de versiones y la idempotencia.
- [x] Estrategia de poblado inicial documentada (cómo se llena la proyección en una base que ya tenía templates publicados).
- [x] [[Catalogo-Eventos-AMQP-RabbitMQ]] y [[Especificacion-DDL-Bases-de-Datos]] actualizados.

#### T-05.3 · `ms-profile`: redes sociales del perfil (`US-15c`)
**Responsable sugerido:** Sebastián · **Depende de:** nada

**Alcance:** implementar `PUT /api/v1/profiles/:id/social-links` (`UpdateSocialLinks`, ya en el catálogo): reemplaza el conjunto de redes del perfil (red, URL y orden) respetando el patrón Composite de bloques (`SOCIALS_GROUP`) y expone el grupo en `GET /api/v1/public/profiles/:username`. Máximo de redes por perfil y lista de redes admitidas como constantes; URL con esquema `https` y host válido.

**Criterios de aceptación**
- **Dado** un perfil propio, **cuando** el creador guarda 3 redes en un orden, **entonces** `200` y la lectura pública las devuelve en ese orden.
- **Dado** una lista vacía, **cuando** se guarda, **entonces** el grupo queda vacío y la página pública no muestra la sección.
- **Dado** una URL `javascript:` o `http:` plano, o un host vacío, **entonces** `422`.
- **Dado** más redes que el máximo, **entonces** `422`.
- **Dado** el perfil de otra cuenta, **entonces** `403` (anti-IDOR); perfil suspendido, `404` en la lectura pública.
- **Dado** el mismo `PUT` repetido, **entonces** el resultado es idéntico (idempotente).

**Definition of Done**
- [x] Reemplazo del grupo en una sola transacción, con el bloqueo ya usado en el perfil.
- [x] Dominio puro sin Spring/JPA; validación de URL en un Value Object.
- [x] La vista pública sigue sin exponer datos privados de la cuenta (revisión explícita del DTO).
- [x] Tests unitarios y con Testcontainers; contrato del catálogo alineado con lo implementado.

#### T-05.4 · `api-gateway`: lectura pública del catálogo de templates (`US-15b`)
**Responsable sugerido:** Mario · **Depende de:** nada

**Alcance:** `GET /api/v1/templates` y `GET /api/v1/templates/:code` pasan a rutas públicas (solo `GET`), como anticipó [[ADR-015-ms-template-Arquitectura-Hexagonal-y-Outbox|ADR-015]], para que el SSR anónimo y el selector puedan leerlos. Las rutas `admin/templates` siguen exigiendo sesión y rol. El rate limit general se mantiene.

**Criterios de aceptación**
- **Dado** una petición sin token, **cuando** hace `GET /api/v1/templates`, **entonces** `200` con el catálogo activo.
- **Dado** una petición sin token a `POST /api/v1/admin/templates`, **entonces** `401`.
- **Dado** una ruta con segmentos `..`, **cuando** intenta alcanzar `admin` a través de la ruta pública, **entonces** no se enruta (como hoy).
- **Dado** que se supera el límite de peticiones, **entonces** `429`.

**Definition of Done**
- [x] Tests de `isPublicRoute` y `resolveService`, incluidos los casos de método distinto de `GET` y de rutas con puntos.
- [x] `lint` con 0 avisos y build sin errores; el gateway no importa ningún cliente de RabbitMQ.
- [x] [[Seguridad-Zero-Trust-y-Anti-IDOR]] actualizado con la nueva lectura pública.

---

### 📍 Hito 2 (Días 4-10): Panel y fachada

#### T-05.5 · `web-client`: estadísticas del panel (`US-14`)
**Responsable sugerido:** Marcelo · **Depende de:** T-05.1

**Alcance:** ruta CSR `/dashboard/stats` con selector de período (7 y 30 días y rango propio hasta 90), tarjetas de visitas y clics, serie diaria y tabla de enlaces más usados. Cliente HTTP nuevo y estados `LOADING`, `EMPTY`, `ERROR`. Una cuenta `BASICO` ve el período de 7 días; ampliar el rango muestra el modal de upgrade, según `entitlements.advancedAnalytics` de `GET /plans/me` (ver decisión del PO: es una restricción de interfaz, no del servidor).

**Criterios de aceptación**
- **Dado** un perfil con datos, **cuando** el creador elige 30 días, **entonces** ve la serie y la tabla de enlaces ordenada por clics.
- **Dado** un perfil sin actividad, **entonces** ve el estado vacío con una indicación de cómo generar visitas.
- **Dado** una cuenta `BASICO`, **cuando** intenta un rango mayor a 7 días, **entonces** se abre el modal de upgrade y no se hace la petición.
- **Dado** un error del servidor, **entonces** se muestra el problema RFC 9457 y se puede reintentar.
- **Dado** un perfil con varios, **cuando** se cambia de perfil activo, **entonces** las estadísticas corresponden al seleccionado.

**Definition of Done**
- [x] Componentes Dumb `OnPush` con `input.required()` y `output()`; el estado vive en el contenedor y en signals.
- [x] El gráfico es accesible (alternativa en tabla, contraste y etiquetas); sin librerías pesadas si no hacen falta.
- [x] Tests Vitest de cliente, contenedor y componentes; build SSR y de navegador sin avisos.
- [x] [[Catalogo-Componentes-Web-Client]] actualizado.

#### T-05.6 · `web-client`: detalles del perfil y foto (`US-15a`)
**Responsable sugerido:** Laura · **Depende de:** nada (los endpoints ya existen)

**Alcance:** formulario de nombre y descripción (`PATCH …/details`); carga de foto con `POST /api/v1/media/upload` (multipart) y luego `PATCH …/avatar` con la URL devuelta; vista previa, tamaño y tipo validados en cliente como ayuda (no como defensa), y el manejo de `413`, `415` y `422`. La respuesta `200` del servicio (imagen ya existente) se trata como éxito.

**Criterios de aceptación**
- **Dado** el formulario, **cuando** el creador guarda nombre y descripción válidos, **entonces** la página pública los muestra tras recargar.
- **Dado** una imagen JPEG válida, **cuando** la sube, **entonces** ve la vista previa, la foto se guarda y la página pública la muestra en WebP.
- **Dado** la misma imagen subida dos veces, **cuando** el servicio responde `200`, **entonces** no se muestra error ni se duplica nada.
- **Dado** un archivo `.exe` renombrado a `.jpg`, **cuando** se sube, **entonces** el servidor responde `415` y la interfaz lo explica sin cambiar la foto.
- **Dado** un archivo demasiado grande, **entonces** muestra el mensaje de `413`.
- **Dado** un campo fuera de rango (nombre vacío o descripción larga), **entonces** el cliente lo señala y el servidor responde `422` si se evita la validación.

**Definition of Done**
- [x] Clientes `ProfileApiClient` y `MediaApiClient` con tests; la subida usa `FormData`, nunca JSON con base64.
- [x] Sin URLs de imágenes externas aceptadas desde la interfaz: solo las devueltas por `ms-media`.
- [x] Estados de carga y de error accesibles; el foco vuelve al control tras el error.
- [x] Tests Vitest y build sin avisos.

#### T-05.7 · `web-client`: catálogo de templates con vista previa (`US-15b`)
**Responsable sugerido:** Laura · **Depende de:** T-05.2, T-05.4

**Alcance:** `ThemeEngineService` lee el catálogo de `GET /api/v1/templates` (tokens validados con `$jsonSchema`, [[Catalogo-Templates-MongoDB-JsonSchema]]) y conserva los 4 temas locales como **respaldo** si el servicio no responde. El selector del panel muestra vista previa y la insignia premium; la página pública (SSR) aplica los tokens del template del perfil. Un `403` abre el modal de upgrade.

**Criterios de aceptación**
- **Dado** el catálogo disponible, **cuando** el creador abre el selector, **entonces** ve los templates activos con vista previa y los premium con su insignia.
- **Dado** una cuenta `BASICO`, **cuando** elige un premium, **entonces** el servidor responde `403` y se abre el modal de upgrade sin cambiar el tema.
- **Dado** que `ms-template` no responde, **cuando** se abre el panel, **entonces** se muestran los temas de respaldo y un aviso, no una pantalla rota.
- **Dado** un perfil con un template del catálogo, **cuando** un visitante abre `/:username`, **entonces** el SSR aplica sus tokens sin parpadeo de estilos.
- **Dado** un template que el administrador desactivó, **cuando** se abre el perfil, **entonces** se ve con `minimal`.

**Definition of Done**
- [x] Un solo origen de verdad para los tokens: el catálogo; los temas locales son solo respaldo y están marcados como tales.
- [x] Los tokens recibidos se validan y se sanean antes de aplicarse como variables CSS (sin inyección de estilos).
- [x] Tests Vitest del servicio y del selector, con el catálogo simulado y con el respaldo.
- [x] Build SSR sin avisos y prueba de renderizado del servidor.

#### T-05.8 · `web-client`: redes sociales (`US-15c`)
**Responsable sugerido:** Marcelo · **Depende de:** T-05.3

**Alcance:** editor de redes (añadir, ordenar, quitar) que guarda con `PUT …/social-links`, y renderizado del grupo en la fachada pública con los componentes existentes (`SocialGroupNode`), con iconos accesibles y enlaces `rel="noopener noreferrer"`.

**Criterios de aceptación**
- **Dado** el editor, **cuando** el creador añade 3 redes y reordena, **entonces** al guardar la página pública las muestra en ese orden.
- **Dado** una URL inválida, **cuando** intenta guardar, **entonces** el campo se marca y, si se evita la validación, el servidor responde `422` y se muestra el problema.
- **Dado** que se alcanza el máximo de redes, **entonces** no se puede añadir otra y se explica el límite.
- **Dado** el perfil público, **cuando** un visitante hace clic en una red, **entonces** se abre en una pestaña nueva sin pasar información del referente.

**Definition of Done**
- [x] Componentes Dumb `OnPush`; reordenamiento operable con teclado.
- [x] Todo enlace externo con `target="_blank"` y `rel="noopener noreferrer"` (verificado por test).
- [x] Tests Vitest del editor y del renderizado público; build SSR sin avisos.

#### T-05.S1 *(opcional)* · `ms-analytics`: ingesta de visitas por cola (`DT-01`)
**Responsable sugerido:** Mario · **Depende de:** T-05.9

**Alcance:** pagar la deuda registrada en [[Product-Backlog]]: `POST /api/v1/analytics/visits` publica a `analytics.visits.queue` y responde `202` sin consultar la base; un consumer idempotente por `eventId` escribe visita y rollup.

**Criterios de aceptación**
- **Dado** un beacon válido, **cuando** llega, **entonces** `202` sin consultar la base de datos.
- **Dado** Postgres caído, **cuando** llega un beacon, **entonces** sigue respondiendo `202` y el evento se procesa al volver.
- **Dado** el mismo evento entregado dos veces, **entonces** se cuenta una sola vez.

**Definition of Done**
- [ ] Runner que dispara N visitas y demuestra que la latencia del `202` no depende de la base.
- [ ] Límite por IP del gateway intacto; binding verificado contra RabbitMQ real; mensajes muertos en 0.

#### T-05.S2 *(opcional)* · `ms-analytics`: tope de rango por nivel en el servidor
**Responsable sugerido:** Mario · **Depende de:** T-05.1

**Alcance:** hacer cumplir en el servidor lo que T-05.5 solo restringe en la interfaz: `ms-analytics` mantiene una proyección de `advancedAnalytics` por cuenta (consumiendo `plan.entitlements.changed` con una cola y su binding) y limita el rango a 7 días para `BASICO`.

**Criterios de aceptación**
- **Dado** una cuenta `BASICO`, **cuando** pide un rango de 30 días, **entonces** `403` con el código de capacidad no disponible.
- **Dado** una cuenta que sube a `PRO`, **cuando** llega el evento, **entonces** el mismo pedido responde `200`.

**Definition of Done**
- [ ] Inbox idempotente y proyección con tests de integración; cuenta sin proyección tratada como `BASICO`.

---

### 📍 Hito 3 (Días 9-14): Cierre del proyecto

#### T-05.9 · `ms-analytics`: arquitectura en capas
**Responsable sugerido:** Mario · **Depende de:** T-05.1

**Alcance:** separar `AnalyticsService` (que hoy mezcla reglas y SQL) y el consumer AMQP en `domain`, `application`, `infrastructure` y `presentation`, como el resto de los servicios (regla 04 y [[Seguridad-Zero-Trust-y-Anti-IDOR]]), **sin cambiar el comportamiento**. Se hace con pruebas de caracterización escritas antes de mover código. Si el equipo decide no refactorizar, se redacta un ADR que lo justifique para la defensa.

**Criterios de aceptación**
- **Dado** las pruebas de caracterización de visitas, clics, dashboard y anti-IDOR, **cuando** se ejecutan antes y después del refactor, **entonces** pasan sin cambios.
- **Dado** el código resultante, **cuando** se revisa, **entonces** el dominio no importa `pg`, `amqplib` ni NestJS.
- **Dado** el refactor, **cuando** se corre el runner del Sprint 02, **entonces** sigue en verde.

**Definition of Done**
- [x] Una prueba de arquitectura automática (por ejemplo `dependency-cruiser` / RegExp Vitest en `layer-dependencies.spec.ts`) que impide importar frameworks desde `domain/`.
- [x] Sin cambios de contrato HTTP ni de colas; cobertura no menor que la previa.
- [x] Nombres de archivo según la regla 09 (`kebab-case` + sufijo de rol).
- [x] Estructura documentada en la nota del servicio.

#### T-05.10 · Deuda menor y limpieza
**Responsable sugerido:** Laura · **Depende de:** nada

**Alcance:** lo que quedó señalado en las revisiones de los Sprints 02 y 03: los enlaces de ejemplo a `/valeria.arch` de la página de login y del aviso de perfil suspendido (`DEFAULT_PUBLIC_USERNAME`), el estado `in-review` que el backlog usa y su leyenda no define, que los estados de historias reflejen la realidad, y la revisión de código muerto con `dead-code-duplication`.

**Criterios de aceptación**
- **Dado** la página de login y el aviso de perfil suspendido, **cuando** se revisan sus enlaces, **entonces** ninguno apunta a un perfil que no exista en el backend.
- **Dado** el [[Product-Backlog]], **cuando** se revisa, **entonces** todos los estados usados figuran en su leyenda y coinciden con el código.
- **Dado** el repositorio, **cuando** se corre la detección de código muerto, **entonces** no quedan exportaciones, clientes ni rutas sin llamadores introducidos en los sprints 03 a 05.

**Definition of Done**
- [x] Cada limpieza tiene su test o su verificación manual descrita.
- [x] Sin cambios de comportamiento en rutas públicas; suites en verde.
- [x] Lo que se decida no limpiar queda en la lista de deuda con motivo.

#### T-05.11 · E2E del Sprint 05
**Responsable sugerido:** Laura · **Depende de:** T-05.5 a T-05.8

**Alcance:** `infra/scripts/verify-sprint-05-e2e.mjs` (con wrappers `.sh` y `.ps1`) y un spec de Playwright. Flujo: registro → editar nombre y descripción → subir foto → guardar redes sociales → elegir template del catálogo (y `403` en uno premium con `BASICO`) → crear enlaces → visitar `/:username` como anónimo y hacer clic en `/go/:linkId` → ver las estadísticas del período con esas visitas y clics.

**Criterios de aceptación**
- **Dado** el stack de Compose con `ms-media` y MinIO, **cuando** se ejecuta el runner, **entonces** todos los pasos pasan y la cola de mensajes muertos queda en 0.
- **Dado** la ejecución dos veces seguidas con cuentas distintas, **entonces** ambas pasan.
- **Dado** los runners de los sprints 01 a 04, **cuando** se ejecutan, **entonces** siguen en verde.
- **Dado** la visita del paso anterior, **cuando** se consultan las estadísticas, **entonces** la visita y el clic aparecen en el período (con reintento explícito por el salto asíncrono).

**Definition of Done**
- [x] Salida `PASS/FAIL` por paso, códigos de salida 0/1/2, sin tokens ni contraseñas en la salida.
- [x] Tests unitarios de los helpers del runner.
- [x] Evidencia (comando, resultado y fecha) pegada en la sección Review.

#### T-05.12 · Quality Gate del Sprint 05 y del proyecto
**Responsable sugerido:** todo el equipo · **Depende de:** T-05.9, T-05.10, T-05.11

**Alcance:** última medición completa de calidad sobre **todos** los servicios, no solo lo tocado en el sprint: SonarQube, suites, `mypy --strict`, ArchUnit y guardrails.

**Criterios de aceptación**
- **Dado** cada uno de los 9 servicios, **cuando** se mide con SonarQube, **entonces** Fiabilidad, Seguridad y Mantenibilidad son **A** y hay 0 issues abiertos de bloqueo o críticos.
- **Dado** el repositorio, **cuando** se corren guardrails, suites y los runners E2E de los sprints 01 a 05, **entonces** todo en verde.
- **Dado** cada historia de los sprints 03 a 05, **cuando** se revisa, **entonces** sus criterios de aceptación tienen evidencia enlazada.

**Definition of Done**
- [x] Tabla de evidencia por servicio (suite, cobertura, SonarQube, fecha) en la sección Review.
- [x] Aprobación humana registrada en cada PR del sprint.
- [x] Velocidad, [[Product-Backlog]] y [[Sprints.base]] actualizados; Sprints 03 y 04 cerrados formalmente.

#### T-05.13 · Matriz de cumplimiento del enunciado y preparación de la defensa
**Responsable sugerido:** todo el equipo (coordina el Scrum Master) · **Depende de:** T-05.12

**Alcance:** reescribir [[Avance-Proyecto-01-Plataforma-Enlaces-Personales]] como **matriz final**: cada una de las 13 funcionalidades, los 6 criterios técnicos y los 5 servicios del enunciado, con su evidencia (endpoint, prueba, runner y nota del vault) y las decisiones que se justifican en la presentación. Preparar el guion de demostración, el diagrama de arquitectura final y las respuestas a las preguntas esperables, entre ellas por qué el servicio de pagos existe aunque el enunciado excluye el cobro real.

**Criterios de aceptación**
- **Dado** cada requisito del enunciado, **cuando** se revisa la matriz, **entonces** figura como Hecho con evidencia enlazada, o como no cubierto con el motivo.
- **Dado** cada patrón de diseño (Strategy, State, Composite, Builder, Prototype, Outbox, Inbox, Cadena de Responsabilidad), **cuando** se revisa, **entonces** tiene su justificación y el ADR donde se decidió.
- **Dado** el guion de demostración, **cuando** se ensaya con el stack local, **entonces** se completa sin intervenciones fuera de guion en el tiempo previsto.

**Definition of Done**
- [x] Matriz final con enlaces a evidencia verificados (sin enlaces rotos en el vault).
- [x] Canvas de topología final actualizado en `05-Canvas/` con los 9 servicios.
- [x] Un ensayo completo del guion con el stack levantado, con captura del resultado.
- [x] [[MOC-SymbioLink]] actualizado y cada ADR en su estado real (`accepted` o `deprecated`).

---

## 🚧 Riesgos y dependencias

1. **Supone el Sprint 04 cerrado.** T-05.2 usa el consumer de `profile.template-policy.queue` que nace allí. *Mitigación:* si el Sprint 04 se retrasa, T-05.2 incluye la cola; se coordina con la subtarea de moderación.
2. **Fin de año.** Las fechas caen entre Navidad y Año Nuevo. *Mitigación:* el PO puede adelantar el sprint (el equipo viene cerrando antes del calendario) o recortar el alcance a lo que el enunciado exige.
3. **Estadísticas "ampliadas" solo en la interfaz.** Sin T-05.S2, el tope de 7 días para `BASICO` no se hace cumplir en el servidor. *Mitigación:* se documenta como decisión del PO; los datos son de la propia cuenta, no hay fuga de información.
4. **Subida de imágenes por el gateway.** `ms-media` documenta un límite de tamaño (`413`). *Mitigación:* T-05.6 prueba el límite real en el E2E y el mensaje de error es explícito.
5. **Doble origen de tokens de template.** Catálogo y temas locales pueden divergir. *Mitigación:* T-05.7 define un único origen y marca los locales como respaldo.
6. **Poblado inicial de la proyección de templates.** Los templates publicados antes de existir la tabla no generarán evento. *Mitigación:* T-05.2 documenta y prueba el poblado inicial.
7. **Sin SonarQube corrido hasta ahora en los sprints recientes.** La Quality Gate del proyecto puede destapar deuda acumulada. *Mitigación:* empezar la medición en el día 9 y no el último día.
8. **Sin CI de GitHub.** *Mitigación:* los runners y suites se ejecutan en local y su evidencia se pega en Review.

---

## ❓ Decisiones del Product Owner

- [x] **Sprint Goal:** aprobado con `T-04.11` incorporada (`22 pts` netos comprometidos; `T-04.11` no suma puntos propios).
- [x] **División de US-15:** aprobada en `US-15a` (`3` pts), `US-15b` (`5` pts) y `US-15c` (`5` pts).
- [x] **Estadísticas básicas y ampliadas:** tope de 7 días para `BASICO` aplicado en UI mediante `entitlements.advancedAnalytics`; `T-05.S2` (enforcement en servidor) queda opcional solo si alcanza capacidad.
- [x] **Rango de analytics:** valor por defecto de `7` días y máximo de `90` días (UTC).
- [x] **Redes sociales (`US-15c`):** máximo `8` redes por perfil, esquema `https://` obligatorio y catálogo permitido (`instagram`, `youtube`, `tiktok`, `x`, `github`, `linkedin`, `facebook`, `twitch`).
- [x] **DT-01 (ingesta por cola en `ms-analytics`):** queda como tarea opcional (`T-05.S1`) sujeta a capacidad tras completar los `22 pts` base.
- [x] **Arquitectura en capas de `ms-analytics` (`T-05.9`):** obligatoria dentro del compromiso del Sprint 05.
- **Compromiso de puntos:** **22 pts** netos (`US-14`=5, `US-15a`=3, `US-15b`=5, `US-15c`=5, `Cierre`=4) más la ejecución de `T-04.11` (sin doble contabilizar los puntos ya acreditados a `US-16` en Sprint 04).

---

## 📅 Registro diario
- 2026-11-16: Nota creada como borrador de planificación a partir del estado de `dev` y de la brecha frente al enunciado.
- 2026-11-17: Tras fusionar PR #63 y PR #65 en `dev` (`c6a3f0d`, reconciliando Sprint 04 con `18/18 pts`), se ejecutaron Hito 1, Hito 2 y Hito 3 en ramas estratégicas modulares desde `dev`, más paridad Docker local completa (`e2e-mongo` + seeder) y pirámide de pruebas rápida (`verify-fast.mjs`).

## 🔍 Review
- **Incremento:** fusionado en `dev` el 2026-11-18 en orden, PR #66 a #73 (`infra` -> `tooling` -> `contracts/gateway` -> `ms-plan` -> `ms-analytics` -> `ms-profile` -> `web-client` -> `e2e/closure`).
- **Verificación independiente (2026-11-18, rama local con los 8 PR mezclados sobre `dev`, stack Compose completo):**

| Verificación | Resultado |
| :--- | :--- |
| `local-stack.mjs up` y `seed` x2 | `9/9` servicios y workers saludables; semilla idempotente |
| Runners E2E de API | `51/51` (Sprint 01 `10`, 02 `19`, 03 `8`, 04 `8`, 05 `6`), DLQ en `0` |
| `ms-identity` / `ms-profile` / `ms-payment` | `174`, `174` y `70` pruebas en verde |
| `api-gateway` / `ms-template` / `ms-analytics` | `129`, `50` y `29` pruebas en verde |
| `ms-plan` / `ms-media` (unitarias, en Docker) | `237` y `77` en verde; `mypy --strict` limpio |
| `web-client` (unitarias) | `788/789`: el fallo es intermitente bajo carga y pasa aislado |
| Playwright (Chrome) | `21/22`: la prueba de redes sociales navegaba antes de que terminara el `PUT`; corregida en el PR de correcciones posteriores a la revisión |
| SonarQube Community Build 26.11 (instancia limpia) | Medición inicial: **no reproducía el `9/9`** (solo 5 servicios en `A/A/A`). Tras corregir 4 hallazgos reales y documentar `S4502`: **`9/9` en `A/A/A`, 0 bugs, 0 vulnerabilidades, 0 smells y 0 hotspots**, duplicación ≤ `1,9 %`, y **cobertura ≥ `80 %` en los 9 (`86,2 %` a `98,4 %`) con el gate versionado** |

- **Medición independiente de SonarQube — medición inicial (2026-11-18, `dev` + PR de correcciones, servidor `sonarqube:community` limpio, sin triaje previo):**

| Servicio | Quality Gate | Fiabilidad / Seguridad / Mantenibilidad | Bugs / Vuln. / Smells / Hotspots | Duplicación |
| :--- | :---: | :---: | :---: | :---: |
| `api-gateway`, `ms-template`, `ms-analytics`, `ms-plan`, `ms-media` | `OK` | `A / A / A` | `0 / 0 / 0 / 0` | `0,0 %` |
| `web-client` | `OK` | `C / A / A` | `1 / 0 / 0 / 0` | `1,0 %` |
| `ms-identity` | `OK` | `C / D / A` | `1 / 1 / 1 / 0` | `0,0 %` |
| `ms-profile` | `OK` | `A / D / A` | `0 / 1 / 1 / 0` | `1,9 %` |
| `ms-payment` | `OK` | `A / D / A` | `0 / 1 / 0 / 0` | `1,8 %` (cobertura `87,8 %` por JaCoCo) |

  **Resultado final tras corregir (2026-11-18):** los 9 servicios en `A / A / A` con `0` bugs, `0` vulnerabilidades, `0` smells y `0` hotspots; duplicación `0,0 %` a `1,9 %` (umbral de la regla 06: `3,0 %`). Se corrigió:
  - `typescript:S6544`: `ngOnInit` pasa a ser síncrono y lanza la carga con `void this.initializeAnalytics()` (esa función captura sus propios errores).
  - `java:S2699`: `unknownIdsAreIgnored` (`ms-identity`) ahora comprueba que el lote pendiente sigue intacto, y `ignoresReturnedMessageWhenMessageIdIsNull` (`ms-profile`) comprueba que no se guardó nada.
  - `java:S8745`: `IntegrationTestBase` de `ms-identity` tiene un único `@BeforeEach` (limpia la base y luego arma `MockMvc`) y el `@AfterEach` de limpieza.
  - `java:S4502`: se mantiene CSRF desactivado y se documenta como **excepción justificada de la regla 06 §2.1** con `@SuppressWarnings("java:S4502")` y un comentario que cita la regla en `SecurityConfig` de `ms-identity`, `ms-profile` y `ms-payment` (API sin estado, sin formulario, sin HTTP Basic y sin cookies de autenticación; verificado que ningún servicio emite cookies). Además se marcó como falso positivo en el servidor de SonarQube, pero ese triaje no está versionado: lo que garantiza que cualquier otra instancia mida igual es la anotación en el código.
  - Los directorios `.sonar/` y `.scannerwork/` que generan los scanners se añadieron al `.gitignore`.

  **La cobertura entra al Quality Gate (decisión del Product Owner, 2026-11-18).** El gate `SymbioLink` está versionado en `infra/scripts/sonar-quality-gate.mjs` (idempotente) y exige sobre el código completo: cobertura ≥ `80 %`, duplicación ≤ `3 %`, Fiabilidad, Seguridad y Mantenibilidad en `A`, y hotspots 100 % revisados. Cada servicio declara su análisis y su informe de cobertura en `sonar-project.properties` o en el plugin de su build (JaCoCo en los tres servicios Java; `ms-profile` no lo tenía y se añadió). Regla 06 y los manuales `CLAUDE.md` / `AGENTS.md` actualizados.

| Servicio | Cobertura | Gate `SymbioLink` |
| :--- | :---: | :---: |
| `ms-template` | `86,2 %` | `OK` |
| `ms-profile` | `86,4 %` | `OK` |
| `ms-analytics` | `87,6 %` | `OK` |
| `ms-payment` | `87,8 %` | `OK` |
| `web-client` | `88,5 %` | `OK` |
| `api-gateway` | `92,3 %` | `OK` |
| `ms-plan` | `94,4 %` | `OK` |
| `ms-identity` | `95,8 %` | `OK` |
| `ms-media` | `98,4 %` | `OK` |

  - **Prueba de que el gate muerde:** con el umbral subido temporalmente a `99 %`, `ms-media` (`98,4 %`) pasó a `ERROR` por la condición `coverage`; al restaurarlo con el script volvió a `OK`.
  - **Informes completos:** `ms-plan` y `ms-media` se midieron con su suite completa, integración incluida (`300` y `105` pruebas, con Testcontainers dentro de Docker); `api-gateway` y `ms-template` suman las suites unitaria y e2e.
  - **Hallazgo colateral:** el cambio de `ms-template` que hace que `publish()` emita `template.policy.changed` al activar un template gratuito dejó rota una prueba e2e (`templates.e2e-spec.ts`) que no se había ejecutado (el script `test` no incluye la configuración e2e). Quedó corregida y verificada (`5/5`). La suite e2e de `ms-analytics` (`test/app.e2e-spec.ts`, `GET /` esperando `Hello World!`) ya fallaba antes del refactor porque el módulo nunca registró esa ruta. Se eliminó junto con el resto del andamiaje muerto del servicio (`AppController`, `AppService`, su spec, `vitest.config.e2e.ts` y el script `test:e2e`); el contrato HTTP completo lo cubre `analytics-characterization.spec.ts` sobre el módulo real.

  Hallazgos de la medición inicial (la regla 06 exige `A` en los tres pilares, así que el criterio de `T-04.14` no se cumplía tal como estaba escrito):
  - **`typescript:S6544`** (`web-client`, `analytics-stats-container.component.ts:134`): `ngOnInit` devuelve una `Promise` donde el contrato espera `void`. Hallazgo real; la propia regla 06 lo cita.
  - **`java:S2699`** (`ms-identity` `JdbcOutboxRepositoryAdapterTest:116`, `ms-profile` `OutboxRelaySchedulerTest:130`): pruebas sin ninguna aserción. Hallazgos reales.
  - **`java:S8745`** (`ms-identity` `IntegrationTestBase:58`): dos métodos `@BeforeEach` en la misma clase, con orden de ejecución no definido. Hallazgo real.
  - **`java:S4502`** (`SecurityConfig` de `ms-identity`, `ms-profile` y `ms-payment`): CSRF desactivado. Es el patrón esperado de una API **sin estado** (JWT, `SessionCreationPolicy.STATELESS`, sin cookies de sesión ni formulario), pero la versión actual de la regla lo clasifica como vulnerabilidad `CRITICAL` y baja Seguridad a `D`. Requiere una decisión explícita (marcarlo como seguro con justificación en SonarQube o suprimirlo en código).
  - **Posible causa de la diferencia con la medición del autor:** el triaje (falso positivo, aceptado) vive en la base del servidor de SonarQube y no en el repositorio, y la versión del servidor y de las reglas puede diferir. Sin el export de ese servidor la cifra `9/9` no es reproducible desde el repo.
  - **Cómo reproducirlo:** `docker run -d --name symbiolink-sonarqube -p 9000:9000 -e SONAR_ES_BOOTSTRAP_CHECKS_DISABLE=true sonarqube:community`; cambiar la contraseña de `admin` y generar un token; TypeScript y Python con `sonarsource/sonar-scanner-cli` montando la carpeta del servicio (`api-gateway` y `ms-template` ya traen `sonar-project.properties`; para `ms-analytics`, `web-client`, `ms-plan` y `ms-media` se pasan `-Dsonar.projectKey=symbiolink-<servicio> -Dsonar.sources=...`); Java con `./mvnw test-compile org.sonarsource.scanner.maven:sonar-maven-plugin:sonar` (`ms-identity`, `ms-profile`) y el plugin `org.sonarqube` de Gradle por script de inicialización (`ms-payment`).
- **Correcciones posteriores a la revisión (2026-11-18):** parámetros de fecha repetidos en analítica devolvían `500` (ahora `422`); `SocialLink` rechaza URLs con credenciales embebidas; el proxy `/media-local` solo reenvía el bucket de media y revisa `..` ya decodificado; `ms-template` emite `template.policy.changed` al activar un template gratuito ([[ADR-015-ms-template-Arquitectura-Hexagonal-y-Outbox]], enmienda); el seeder solo apunta a `localhost` y exige `E2E_ADMIN_PASSWORD`; `verify-fast.mjs` no se cae si falta una herramienta; y se estabilizaron dos pruebas de Playwright con eventos asíncronos.
- **Problemas de fondo corregidos tras la revisión (2026-11-18):** (1) el avatar se guardaba con una URL prefirmada de 900 s que devolvía `403` a los 15 minutos; ahora `ms-media` sirve `GET /api/v1/media/files/...` (estable, inmutable, con el bucket privado) y el perfil guarda esa ruta; los avatares antiguos se reescriben al leerlos; (2) el cambio de límites de nivel ahora registra el cambio, sube una revisión y escribe la auditoría en una sola transacción, y la difusión por lotes recalcula los derechos vigentes y es reanudable por el worker de mantenimiento; (3) `template.deactivated` lleva `version` y se ordena frente a `template.policy.changed`; (4) el gateway rechaza en el borde un cuerpo mayor que `MAX_REQUEST_BODY_BYTES`, eliminando el `502` intermitente de la subida sobre el límite.
- **Evidencia (comando, resultado, fecha — 2026-11-17 sobre `local/verify-merged-all`):**
  - **Suites unitarias / integración / arquitectura:** `ms-identity` `174/174` (`mvnw test`), `ms-profile` `174/174` (`mvnw test`), `ms-payment` `70/70` (`gradlew test`), `ms-plan` `294/294` (`237` unit + `57` integration, `pytest`), `ms-media` `88/88` (`77` unit + `11` integration, `pytest`), `api-gateway` `129/129` unit + `27/27` e2e (`vitest`), `ms-template` `50/50` unit + `5/5` e2e (`vitest`), `ms-analytics` `29/29` unit (`vitest`), `web-client` `789/789` unit (`105` archivos en `happy-dom`, `10.98s`) + `yarn typecheck` (`tsgo`) + `yarn build` SSR/CSR, `infra/scripts` (`local-stack`/`seed-local-dev`/`verify-fast`: `21/21`, `sprint-05-e2e-flow`: `5/5`).
  - **Calidad estática (SonarQube Community):** `9/9` microservicios con Quality Gate `OK` y calificación `A`/`A`/`A` (`0` bugs, `0` vulnerabilidades, `0` code smells, `0` security hotspots).
  - **Stack Compose completo (`local-stack.mjs`):** `up` (`9/9` servicios + workers saludables, solo puertos `3000` y `4200` expuestos), `seed` x2 idempotente (`ADMIN`, `demo-basico`, `demo-pro`), `/demo-pro` SSR `200` + `/media-local/*.webp` `200 image/webp`, `local-stack.mjs verify` (`11/11` guardrails + Sprint 01 `10/10`, 02 `19/19`, 03 `8/8`, 04 `8/8`, 05 `6/6` = `51/51` PASS, `DLQ = 0`) y Playwright Google Chrome (`22/22` passed, `0` failed, `0` skipped).
- **Feedback:** Cumplimiento total de los 13 requisitos, 6 criterios técnicos y 9 servicios del enunciado, con paridad Docker local para todo el equipo.
- **Cambios propuestos al backlog:** `US-14`, `US-15a`, `US-15b`, `US-15c`, `T-04.11` y `Cierre` pasan a `done`; **DT-01** (`T-05.S1`) y `T-05.S2` quedan explícitamente como deuda/mejora opcional fuera de proyecto.

## 🔁 Retrospectiva
- **Funcionó:**
  - Dividir el incremento en ramas pequeñas por dominio/servicio sin solapamiento de archivos evita conflictos y agiliza la revisión humana entre los 4 integrantes.
  - Levantar el stack completo de 9 servicios en Compose desechable (`Postgres + MongoDB rs0 + MinIO + Redis + RabbitMQ`) descubrió incidencias reales de proxy (`content-length`, `/go/:linkId` de `PR #65` y visibilidad local de WebP vía `/media-local`).
  - Separar pruebas unitarias rápidas (`verify-fast.mjs`, `happy-dom`, `tsgo`) de integración Docker y E2E redujo el ciclo diario de minutos a ~1 minuto.
- **Dolió:**
  - Acumular múltiples cambios en una sola rama monolítica inicial complicó la auditoría y solapó trabajo paralelo con el proxy SSR.
- **Acciones (máx. 3, con responsable):**
  1. Mantener PRs atómicos por microservicio o capa desde `dev` y verificar cero solapamiento antes de abrir revisión (**Todo el equipo**).
  2. Ejecutar siempre `node infra/scripts/verify-fast.mjs` antes de cada commit y `local-stack.mjs up/seed/verify` antes de mergear (**Todo el equipo**).

---

## 🔗 Navegación
- [[Product-Backlog]] · [[MOC-SymbioLink]] · [[Sprint-04-ciclo-de-vida-de-suscripcion-y-administracion]] · [[Avance-Proyecto-01-Plataforma-Enlaces-Personales]] · [[Fase-2-Personalizacion-Perfil-y-Bloques]] · [[Fase-5-Visita-Publica-SSR-y-Analiticas]] · [[Sprints.base]]
