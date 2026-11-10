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
updated: 2026-11-08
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

## 📍 Estado de entrada (evidencia al 2026-11-08, cierre total del Sprint 01 en `dev`)

- **Sprint 00:** 10/10 pts. Infraestructura Zero-Trust (US-01) y API Gateway (US-02) cerrados con SonarQube Rating A.
- **Sprint 01:** 18/18 pts Done. Fusionados en `dev` vía PRs #24 al #37:
  - `ms-identity` (US-03, 8 pts): Registro Argon2id, JWT RS256, rotación de refresh tokens, logout en Redis y Outbox Relay.
  - `ms-plan` (US-04, 5 pts): Estrategias inmutables (`BASICO`, `PRO`, `ENTERPRISE`), Inbox consumer idempotente, `GET /plans/me`, Upgrade/Downgrade con Outbox transaccional.
  - `ms-template`, `ms-profile` y `web-client` (US-05, 5 pts): Catálogo de temas con `$jsonSchema` en MongoDB Atlas y outbox (ADR-015); alta inicial de perfil con bloqueo pesimista y anti-IDOR (ADR-013); componentes Angular 21+ `OnPush` con Signals y servicios HTTP (ADR-012); Walking Skeleton E2E 10/10 verificado en Docker Compose (ADR-014).
- **Diseño UX/UI y Frontend:** Stitch Design System (#23) completamente integrado en `dev` con tokens, moléculas, organismos, contenedores y estados de pantalla.
- **Historial de velocidad:** 2 sprints cerrados (10 pts + 18 pts). **Promedio histórico: 14 pts/sprint**.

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

1. **Dependencia de eventos entre `ms-plan` y `ms-profile`:** `ms-plan` ya emite `plan.entitlements.changed` en RabbitMQ vía outbox transaccional (ADR-008). `ms-profile` debe implementar el listener en `profile.entitlements-changed.queue` para actualizar dinámicamente las cuotas del usuario tras upgrades/downgrades (US-07).
2. **Fachada Pública SSR (`/:username`) y rutas públicas en Gateway:** Requiere que el Gateway permita `GET /api/v1/public/profiles/:username` y `GET /api/v1/templates/:code` sin token JWT (ADR-015), conectando con la Zona A SSR de Angular 21+.
3. **Ingesta asíncrona no bloqueante (`ms-analytics`):** `POST /api/v1/analytics/visits` y `/events` deben responder `202 Accepted` de inmediato sin bloquear la renderización de la fachada pública.
4. **Almacenamiento de avatares en `ms-media`:** Validación estricta de Magic Numbers (2048 bytes), hashing SHA-256 para deduplicación, conversión WebP con Pillow y presigned URLs hacia MinIO (US-06).
5. **Calidad y SonarQube:** Mantener Rating A, 0 warnings, cobertura de tests unitarios y de integración con Testcontainers/Vitest/pytest.

---

## ❓ Decisiones del Product Owner

- [ ] ¿Se aprueba el Sprint Goal propuesto o se cambia?
- [x] Se dividen US-07 y US-09 en el backlog antes del planning (PO, 2026-11-05).
- [x] Sprint 01 completado al 100% (18/18 pts) el 2026-11-08; todo el incremento está integrado en `dev`.
- [x] Diseño Stitch y tokens integrados en el web-client (#23).
- [ ] ¿US-06 y US-08 entran como alcance del Sprint 02 o se prioriza US-07 completa y US-09?

---

## 🛠️ Desglose de Tareas por Hito

> [!NOTE]
> Se completa formalmente en la sesión de planning, con responsables y estimaciones definitivas.

### 📍 Hito 1 (Días 1-6): Núcleo de Perfil y Enlaces en `ms-profile` (US-07a, US-07b)
- [ ] Implementar Composite Pattern de enlaces y bloques de contenido en `ms-profile`.
- [ ] Implementar consumidor de `profile.entitlements-changed.queue` en `ms-profile`.
- [ ] Endpoints REST protegidos para gestión de enlaces (`POST`, `PATCH`, `DELETE`, `PUT /reorder`).

### 📍 Hito 2 (Días 7-12): Fachada Pública SSR, Dashboard CSR y Analítica (US-09, US-08)
- [ ] Implementar endpoints públicos `GET /api/v1/public/profiles/:username` y vista Angular SSR `/:username`.
- [ ] Dashboard CSR de edición de enlaces conectando `web-client` con `ms-profile`.
- [ ] Ingesta `202 Accepted` en `ms-analytics` y beacon de visita desde SSR.

### 📍 Hito 3 (Días 13-14): Integración E2E y Quality Gate
- [ ] Flujo E2E completo: *Login JWT → crear enlaces/bloques → visitar `/:username` en SSR anónimo → registrar evento en `ms-analytics` → verificar rollup*.
  - *Avance (2026-11-10):* el runner `infra/scripts/verify-sprint-02-e2e.mjs` ya existe (ver [[Guia-E2E-Local-Compose-Sprint-01]]). Los 14 pasos de registro, perfil y subida de imágenes (`ms-media`, US-06) pasan contra el stack real con MinIO; los 5 pasos de enlaces, fachada pública y analítica figuran como `SKIP` pendientes. Con `--strict-pending` fallan, para exigir el sprint completo.
- [ ] Verificación de Quality Gates (`AGENTS.md` §6): 0 warnings, funciones <= 20 líneas, complejidad cognitiva <= 8, SonarQube Rating A.

---

## 📅 Registro diario
- 2026-11-05: Nota creada como borrador inicial de planificación.
- 2026-11-08: Actualización del borrador tras el cierre exitoso de Sprint 01 con 18/18 pts en `dev`. Resolución de conflictos con `dev` y consolidación en el Second Brain.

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
