---
title: "Tasks: UI Design System y Componentes Angular del Sprint 01"
type: project
status: active
tags:
  - project/sprint-01
  - frontend/angular
  - design/stitch
aliases:
  - "Tasks UI Sprint 01"
date: 2026-11-05
updated: 2026-11-05
related:
  - "[[MOC-SymbioLink]]"
  - "[[Sprint-01-identidad-planes-diseno-componentes]]"
  - "[[Sprint-01-UI-Spec]]"
  - "[[Sprint-01-UI-Plan]]"
---

> [!NOTE] Origen
> Movida desde `specs/sprint-01-ui/tasks.md` (PR #23). Navegación: [[Sprint-01-UI-Spec]] · [[Sprint-01-UI-Plan]] · [[MOC-SymbioLink]].

# Tasks: Sprint 01 UI Design System & Angular 21+ Components (1.1a Laura + 1.1b Sebastián)

**Input**: `specs/sprint-01-ui/spec.md`, `specs/sprint-01-ui/plan.md`, `apps/symbiolink-web-client/DESIGN.md`

---

## Phase 1: Setup & Governance Alignment
- [x] **T001** Actualizar glob en `.agents/rules/01-frontend-angular-ssr-csr.mdc` a `apps/symbiolink-web-client/**/*`.
- [x] **T002** Configurar `src/index.html` y `src/styles.css` con el sistema completo de Design Tokens (`--sl-*`, `--theme-*`), layout `open-plane` (Zona B) y layout `quiet-instrument` (Zona A) cumpliendo `design-taste-frontend`.

## Phase 2: Modelos de Dominio UI y Motor de Temas `$jsonSchema` (Sub-tarea 1.1a Laura)
- [x] **T003** Crear `src/app/core/models/view-state.model.ts` (`ViewState`, `ProblemDetails`, `QuotaLockContext`).
- [x] **T004** Crear `src/app/core/models/theme-template.model.ts` (`ThemeTemplate`, `TemplateTokens`, categorías y tipos `$jsonSchema`).
- [x] **T005** Crear `src/app/core/models/bio-link.model.ts` (`UserProfileSummary`, `PublicProfileReadModel`, `BioLinkNode` union discriminada, comandos CQS).
- [x] **T006** Crear `src/app/core/services/theme-engine.service.ts` con los 4 temas fundacionales (`minimal`, `dark`, `creator`, `professional`) y conversión determinista a variables CSS `--theme-*`.
- [x] **T007** Crear `src/app/core/services/workspace-facade.service.ts` con Signals reactivas para perfiles, árbol de nodos, cuotas (`1/1` perfiles, `5/5` enlaces) y perfiles públicos de demostración (`valeria.arch` activo y `spam-account` suspendido).

## Phase 3: Componentes Transversales de los 5 Estados Visuales (Sub-tarea 1.1a Laura)
- [x] **T008** Crear `src/app/shared/components/view-states/skeleton-loader.component.ts` (`LOADING`).
- [x] **T009** Crear `src/app/shared/components/view-states/empty-state-card.component.ts` (`EMPTY`).
- [x] **T010** Crear `src/app/shared/components/view-states/quota-upgrade-modal.component.ts` (`QUOTA_LOCKED_403`).
- [x] **T011** Crear `src/app/shared/components/view-states/problem-details-banner.component.ts` (`ERROR` RFC 9457).

## Phase 4: Módulo 1 (Onboarding Argon2id) y Módulo 5 (Catálogo de Temas) (Sub-tarea 1.1a Laura)
- [x] **T012** Crear `src/app/features/auth/components/register-form.component.ts` y `src/app/features/auth/components/login-form.component.ts` (Dumb `OnPush`).
- [x] **T013** Crear `src/app/features/auth/containers/auth-page-container.component.ts` (Smart Container con `@switch (state())`).
- [x] **T014** Crear `src/app/features/themes/components/template-selector.component.ts` (Dumb `OnPush` para los 4 temas `$jsonSchema`).

## Phase 5: Módulos 2, 3 y 4 del Estudio del Creador (Sub-tarea 1.1b Sebastián)
- [x] **T015** Crear `src/app/features/profiles/components/profile-switcher-dropdown.component.ts` y `src/app/features/dashboard/components/dashboard-navbar.component.ts` (Módulo 2).
- [x] **T016** Crear `src/app/features/link-editor/components/link-create-form.component.ts` y `src/app/features/link-editor/components/link-item-card.component.ts` (Módulo 3).
- [x] **T017** Crear `src/app/features/live-preview/components/live-device-preview.component.ts` con atributo `data-ui` (Módulo 4).
- [x] **T018** Crear `src/app/features/dashboard/containers/dashboard-home-container.component.ts` integrando Módulos 2, 3, 4, 5 y los 5 `ViewState`.

## Phase 6: Módulo 8 Fachada Pública SSR `/:username` y Routing Híbrido (Sub-tarea 1.1b Sebastián)
- [x] **T019** Crear `public-profile-header.component.ts`, `public-link-button.component.ts`, `composite-block-renderer.component.ts` y `suspended-profile-notice.component.ts`.
- [x] **T020** Crear `public-profile-page-container.component.ts` con inyección SSR de OpenGraph, Schema.org JSON-LD y soporte de estado `410 Gone` (`noindex`).
- [x] **T021** Configurar `app.routes.ts`, `app.routes.server.ts`, `app.ts` y `app.html`.

## Phase 7: Verificación Unitaria y Gate `design-taste-frontend`
- [x] **T022** Actualizar `src/app/app.spec.ts` con pruebas unitarias para los 4 temas `$jsonSchema`, los 5 `ViewState`, Onboarding, Dashboard y Fachada Pública SSR.
- [x] **T023** Ejecutar compilador AOT Angular (`ngc -p tsconfig.app.json` y `tsconfig.spec.json`) y `lint.mjs` de `design-taste-frontend` con **0 FAIL y 0 WARN**.
