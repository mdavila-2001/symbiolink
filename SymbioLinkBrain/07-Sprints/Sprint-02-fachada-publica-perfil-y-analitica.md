---
title: "Sprint 02: Perfil, Enlaces, Fachada Pública y Analítica"
type: sprint
status: planned
sprint: 2
goal: "PROPUESTO (pendiente de aprobación del Product Owner): un usuario autenticado gestiona su perfil y sus enlaces, y su fachada pública /:username se visita y registra analítica."
start: 2026-11-16
end: 2026-11-29
committed_points: 0
done_points: 0
tags:
  - project/sprint-02
  - service/ms-profile
  - service/ms-analytics
  - service/ms-media
  - frontend/angular
aliases:
  - "Sprint 2"
  - "Sprint 02"
  - "Sprint 02: Perfil, Enlaces y Fachada Pública"
date: 2026-11-05
updated: 2026-11-05
related:
  - "[[Product-Backlog]]"
  - "[[MOC-SymbioLink]]"
  - "[[Sprint-01-identidad-planes-diseno-componentes]]"
  - "[[Fase-2-Personalizacion-Perfil-y-Bloques]]"
  - "[[Fase-3-Gestion-de-Enlaces-y-Programacion]]"
  - "[[Fase-5-Visita-Publica-SSR-y-Analiticas]]"
  - "[[Catalogo-Contratos-Endpoints-REST]]"
  - "[[ADR-005-Gateway-Redis-Fail-Closed-y-Layerbase]]"
---

# 🏃 Sprint 02: Perfil, Enlaces, Fachada Pública y Analítica

> [!WARNING] Borrador de planificación
> Esta nota **no es un compromiso**. El Sprint Goal, el alcance y los puntos comprometidos los fija el Product Owner en el planning. Hasta entonces `status: planned` y `committed_points: 0`. La ventana de fechas supone sprints consecutivos de 14 días ([[Product-Backlog]]).

> [!IMPORTANT]
> **Sprint Goal propuesto:** Un usuario autenticado gestiona su perfil y sus enlaces, y su fachada pública `/:username` se visita y registra analítica.

---

## 📍 Estado de entrada (evidencia al 2026-11-05, día 4 de 14 del Sprint 01)

- **Sprint 00:** 10/10 pts. La US-02 se cerró el 2026-11-04, tres días después del fin del sprint (ver [[Sprint-00-infraestructura-zero-trust-gateway]]).
- **Sprint 01:** 0/18 pts Done. En `dev` no hay código de US-03, US-04 ni US-05: `ms-identity` y `ms-profile` solo tienen la clase principal del scaffold, y no existen ramas remotas de trabajo para esas historias. Puede haber trabajo local sin subir.
- **Diseño UX/UI:** ya existe. Laura lo diseñó y Sebastián lo está revisando (confirmado por el Product Owner el 2026-11-05). No hay entregable en el repositorio; el handoff sigue comprometido para el Día 6 del Sprint 01 (2026-11-07).
- **Historial de velocidad:** un solo sprint cerrado; **sin historial suficiente**. No se emite pronóstico.

> [!NOTE]
> Lo que el Sprint 01 no cierre el 2026-11-15 entra al Sprint 02 antes que cualquier historia nueva. Con 0/18 al día 4, la capacidad real del Sprint 02 depende de esa decisión.

---

## 📋 Candidatos del Sprint Backlog

Orden del [[Product-Backlog]]. Los puntos son los del backlog completo; el compromiso de cada historia queda pendiente de planning y de su división.

| ID | Historia / Alcance | Pts (backlog) | Depende de | Servicio / Módulo | Estado |
| :--- | :--- | :---: | :--- | :--- | :---: |
| **US-07** | Núcleo de Perfil Multi-Perfil 1:N y Anti-IDOR: Composite de enlaces y bloques, cuotas con bloqueo pesimista, política de downgrade, anti-IDOR `(id, accountId)` | 8 | US-03, US-04 y el consumer de `ms-profile` del Sprint 01 | `ms-profile` | `candidate` |
| **US-09** | Frontend: SSR público `/:username` (OpenGraph, JSON-LD) y Dashboard CSR de enlaces | 8 | Gateway (hecho), `ms-identity`, `ms-profile`, `ms-template` | `web-client` | `candidate` |
| **US-08** | Ingesta `202 Accepted` y rollups diarios CQRS | 5 | Ruta pública del gateway (hecha) | `ms-analytics` | `candidate` |
| **US-06** | Magic numbers, SHA-256, WebP y MinIO | 5 | MinIO local | `ms-media` | `candidate` |

Techo elegible sin dividir historias: 26 pts. **No es una propuesta de compromiso.**

### División propuesta (a refinar antes del planning)

US-07 y US-09 son mayores que media iteración y parte de su alcance ya aparece en la "US-05 (Fase 1)" del Sprint 01. Se propone partirlas para que ninguna cruce dos sprints. Los puntos de cada porción se estiman en refinement; no se asignan aquí.

| Porción | Contenido | Contratos (de [[Catalogo-Contratos-Endpoints-REST]]) |
| :--- | :--- | :--- |
| US-07a | Gestión de enlaces: crear, actualizar, activar, desactivar, reordenar, borrar | `POST /api/v1/profiles/:id/links`, `PATCH …/links/:linkId`, `…/activate`, `…/deactivate`, `PUT …/links/reorder`, `DELETE …/links/:linkId` |
| US-07b | Detalles de perfil y bloques de contenido | `PATCH /api/v1/profiles/:id/details`, `POST …/blocks`, `PATCH …/template` |
| US-07c | Lectura pública y política de downgrade | `GET /api/v1/public/profiles/:username` |
| US-09a | Fachada SSR pública `/:username` y beacon de visita | `POST /api/v1/analytics/visits` |
| US-09b | Dashboard CSR del editor de enlaces | consume US-07a |

> [!NOTE]
> La programación de enlaces (`PATCH …/schedule`) y `HideBranding` dependen de planes PRO y quedan fuera del propuesto salvo que el Product Owner los incluya.

---

## 🚧 Riesgos y dependencias

1. **Sprint 01 subestimado (estimación, no dato).** La "US-05 (Fase 1)" de 5 pts reúne diseño, catálogo de `ms-template`, el núcleo inicial de `ms-profile` (consumer, `CreateProfile`, `ClaimUsername`) y componentes Angular. Parte de eso pertenece a US-07 y US-09 en el backlog.
2. **Revisión del diseño.** El diseño existe y Sebastián lo está revisando. El riesgo restante es que la revisión cambie tokens o componentes después de que arranque el trabajo Angular del Día 7, con retrabajo para US-09.
3. **Concentración de trabajo.** La US-03 (la mayor del Sprint 01) y la revisión recaen en pocas personas; el reparto del Sprint 02 debe equilibrarse en planning.
4. **Contrato de JWT entre servicios.** El gateway exige RS256 con `sub`, `jti`, `role` y `exp`, y lee la lista negra en `jwt:blacklist:<jti>`. `ms-identity` debe emitir y escribir exactamente eso; `iss` y `aud` siguen pendientes ([[ADR-005-Gateway-Redis-Fail-Closed-y-Layerbase]]). El cliente Java de Redis puede necesitar SNI explícito para `rediss://`.
5. **Calidad sin CI.** El CI no corre por facturación de la cuenta. Los gates del Definition of Done se verifican a mano. SonarQube local solo existe para el gateway (`apps/symbiolink-api-gateway/sonar-project.properties`); falta replicarlo en los demás servicios.
6. **Deuda del Sprint 00:** rotar las credenciales de Layerbase, claims `iss`/`aud`, `trust proxy` y un endpoint de readiness.
7. **Independencia de US-06 y US-08.** No dependen de Sprint 01, así que absorben holgura o riesgo sin bloquear la ruta principal.

---

## ❓ Decisiones del Product Owner

- [ ] ¿Se aprueba el Sprint Goal propuesto o se cambia?
- [x] Se dividen US-07 y US-09 en el backlog antes del planning (PO, 2026-11-05). Falta ejecutarlo en refinement, con los puntos de cada porción.
- [x] Qué pasa del Sprint 01 al Sprint 02 si sigue sin código: se decide en el daily del 2026-11-09 (PO, 2026-11-05).
- [x] Diseño UX/UI: Laura lo diseñó y Sebastián lo revisa; no hay bloqueo externo (PO, 2026-11-05).
- [x] Se replica el SonarQube local en los demás servicios (PO, 2026-11-05). Falta fijar si va como tarea del Sprint 01 o al cierre.
- [ ] ¿US-06 y US-08 entran como holgura o se difieren?

---

## 🛠️ Desglose de Tareas por Hito

> [!NOTE]
> Se completa en el planning, con responsables definidos por el equipo. Hasta entonces no se asigna trabajo a personas.

### 📍 Hito 1 (Días 1-6)
- [ ] Por definir en planning.

### 📍 Hito 2 (Días 7-12)
- [ ] Por definir en planning.

### 📍 Hito 3 (Días 13-14): Integración E2E y Quality Gate
- [ ] Flujo E2E candidato: *Registro → Login JWT → crear enlace → visita a `/:username` → métrica visible en el dashboard*.
- [ ] Verificación de los Quality Gates de la sección 6 de `CLAUDE.md`, incluido SonarQube Rating A por servicio tocado.

---

## 📅 Registro diario
- 2026-11-05: Nota creada como borrador de planificación. Sin sprint activo.

## 🔍 Review
- **Incremento:** pendiente.
- **Feedback:** pendiente.
- **Cambios propuestos al backlog:** pendiente.

## 🔁 Retrospectiva
- **Funcionó:** pendiente.
- **Dolió:** pendiente.
- **Acciones (máx. 3, con responsable):** pendiente. Revisar primero las acciones de la retro del Sprint 01.

---

## 🔗 Navegación
- [[Product-Backlog]] · [[MOC-SymbioLink]] · [[Sprint-01-identidad-planes-diseno-componentes]] · [[Fase-3-Gestion-de-Enlaces-y-Programacion]] · [[Fase-5-Visita-Publica-SSR-y-Analiticas]] · [[Sprints.base]]
