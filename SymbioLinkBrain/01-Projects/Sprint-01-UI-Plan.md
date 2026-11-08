---
title: "Plan: UI Design System y Componentes Angular del Sprint 01"
type: project
status: active
tags:
  - project/sprint-01
  - frontend/angular
  - design/stitch
aliases:
  - "Plan UI Sprint 01"
date: 2026-11-05
updated: 2026-11-05
related:
  - "[[MOC-SymbioLink]]"
  - "[[Sprint-01-identidad-planes-diseno-componentes]]"
  - "[[Sprint-01-UI-Spec]]"
  - "[[Sprint-01-UI-Tasks]]"
  - "[[Gobernanza-Constitucion-UI-Stitch]]"
  - "[[01-frontend-angular-ssr-csr]]"
---

> [!NOTE] Origen
> Movida desde `specs/sprint-01-ui/plan.md` (PR #23). Las rutas `specs/` y `.specify/` que cita ya no existen en el repo: los documentos viven ahora en este vault. Navegación: [[Sprint-01-UI-Spec]] · [[Sprint-01-UI-Tasks]] · [[MOC-SymbioLink]].

# Implementation Plan: Sprint 01 UI Design System & Angular 21+ Components

**Branch**: `feat/sprint-01-ui-design-system` | **Date**: 2026-11-05 | **Spec**: `specs/sprint-01-ui/spec.md`  
**Design Doc**: `apps/symbiolink-web-client/DESIGN.md`

---

## Summary

Implementar en `apps/symbiolink-web-client` el diseño UX/UI completo de Google Stitch correspondiente a las sub-tareas **1.1a (Laura)** y **1.1b (Sebastián)** junto con la construcción de componentes Angular 21+ (**Tarea 2.1**), cumpliendo estrictamente las reglas del monorepo (`00`, `01`, `06`, `09`) y las directrices estéticas de `design-taste-frontend`.

---

## Technical Context

- **Language/Version**: TypeScript ~6.0.2 / Angular ^22.2.0 (Standalone + Signals + `@angular/ssr`)
- **Primary Dependencies**: `@angular/core`, `@angular/common`, `@angular/router`, `@angular/forms`, `@angular/platform-browser`, `@angular/ssr` (CERO dependencias externas nuevas en `package.json`)
- **Testing**: Vitest ^5.0.0 (`ng test --watch=false`) + `design-taste-frontend` (`lint.mjs` e `inspect.mjs`)
- **Target Platform**: Web SSR (Node/Express para `/:username`) + CSR SPA (para `/auth` y `/dashboard`)
- **Constraints**: Funciones $\le 20$ líneas, $\le 3$ parámetros, complejidad cognitiva $\le 8$, presupuesto de estilos por componente $< 4\text{ kB}$ (estilos compartidos en `src/styles.css`).

---

## Constitution Check (GATE)

1. **100% Standalone + Signals (`input.required`, `output`, `OnPush`)**: Cumplido en todos los componentes.
2. **Máquina de 5 estados (`ViewState`) con `@switch (state())`**: Cumplido en `AuthPageContainerComponent`, `DashboardHomeContainerComponent` y `PublicProfilePageContainerComponent`.
3. **Cero `any`, cero `null`, funciones $\le 20$ líneas, $\le 3$ parámetros**: Cumplido.
4. **Cero nuevas dependencias en `package.json`**: Cumplido.
5. **Nomenclatura Regla 09 (`kebab-case.<role>.ts`)**: Cumplido en todos los archivos creados.

---

## Blast Radius (Archivos Afectados)

### Archivos de Documentación y Reglas
- `[CREATE]` `apps/symbiolink-web-client/DESIGN.md`
- `[CREATE]` `.specify/memory/constitution.md`
- `[CREATE]` `specs/sprint-01-ui/spec.md`
- `[CREATE]` `specs/sprint-01-ui/plan.md`
- `[CREATE]` `specs/sprint-01-ui/tasks.md`
- `[MODIFY]` `.agents/rules/01-frontend-angular-ssr-csr.mdc` (actualizar glob a `apps/symbiolink-web-client/**/*`)

### Archivos de Código en `apps/symbiolink-web-client/`
- `[MODIFY]` `src/index.html` (idioma `es`, título editorial SymbioLink)
- `[MODIFY]` `src/styles.css` (design tokens `--sl-*`, variables `--theme-*`, layout `open-plane` y `quiet-instrument`)
- `[MODIFY]` `src/app/app.html` (`<router-outlet />` limpio sin el placeholder de gradientes de Angular CLI)
- `[MODIFY]` `src/app/app.css` (vacío / host block limpio)
- `[MODIFY]` `src/app/app.ts` (`App` standalone con `RouterOutlet`)
- `[MODIFY]` `src/app/app.routes.ts` (rutas `/`, `/auth`, `/dashboard`, `/:username`)
- `[MODIFY]` `src/app/app.routes.server.ts` (`RenderMode.Client` para `auth` y `dashboard`, `RenderMode.Server` para `:username`)
- `[MODIFY]` `src/app/app.spec.ts` (tests unitarios actualizados)
- `[CREATE]` `src/app/core/models/view-state.model.ts`
- `[CREATE]` `src/app/core/models/theme-template.model.ts`
- `[CREATE]` `src/app/core/models/bio-link.model.ts`
- `[CREATE]` `src/app/core/services/theme-engine.service.ts`
- `[CREATE]` `src/app/core/services/workspace-facade.service.ts`
- `[CREATE]` `src/app/shared/components/view-states/skeleton-loader.component.ts`
- `[CREATE]` `src/app/shared/components/view-states/empty-state-card.component.ts`
- `[CREATE]` `src/app/shared/components/view-states/quota-upgrade-modal.component.ts`
- `[CREATE]` `src/app/shared/components/view-states/problem-details-banner.component.ts`
- `[CREATE]` `src/app/features/auth/components/register-form.component.ts`
- `[CREATE]` `src/app/features/auth/components/login-form.component.ts`
- `[CREATE]` `src/app/features/auth/containers/auth-page-container.component.ts`
- `[CREATE]` `src/app/features/dashboard/components/dashboard-navbar.component.ts`
- `[CREATE]` `src/app/features/profiles/components/profile-switcher-dropdown.component.ts`
- `[CREATE]` `src/app/features/link-editor/components/link-create-form.component.ts`
- `[CREATE]` `src/app/features/link-editor/components/link-item-card.component.ts`
- `[CREATE]` `src/app/features/themes/components/template-selector.component.ts`
- `[CREATE]` `src/app/features/live-preview/components/live-device-preview.component.ts`
- `[CREATE]` `src/app/features/dashboard/containers/dashboard-home-container.component.ts`
- `[CREATE]` `src/app/features/public-profile/components/public-profile-header.component.ts`
- `[CREATE]` `src/app/features/public-profile/components/public-link-button.component.ts`
- `[CREATE]` `src/app/features/public-profile/components/composite-block-renderer.component.ts`
- `[CREATE]` `src/app/features/public-profile/components/suspended-profile-notice.component.ts`
- `[CREATE]` `src/app/features/public-profile/containers/public-profile-page-container.component.ts`
