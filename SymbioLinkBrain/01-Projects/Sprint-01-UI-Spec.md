---
title: "Spec: UI Design System y Componentes Angular del Sprint 01"
type: project
status: active
tags:
  - project/sprint-01
  - frontend/angular
  - design/stitch
aliases:
  - "Spec UI Sprint 01"
date: 2026-11-05
updated: 2026-11-05
related:
  - "[[MOC-SymbioLink]]"
  - "[[Sprint-01-identidad-planes-diseno-componentes]]"
  - "[[Sprint-01-UI-Plan]]"
  - "[[Sprint-01-UI-Tasks]]"
  - "[[Modulos-UI-Stitch-Angular]]"
  - "[[Estrategia-Frontend-Angular-SSR-CSR]]"
  - "[[01-frontend-angular-ssr-csr]]"
---

> [!NOTE] Origen
> Movida desde `specs/sprint-01-ui/spec.md` (PR #23). Es el spec de las sub-tareas 1.1a y 1.1b del [[Sprint-01-identidad-planes-diseno-componentes|Sprint 01]]. Navegación: [[Sprint-01-UI-Plan]] · [[Sprint-01-UI-Tasks]] · [[MOC-SymbioLink]].

# Feature Specification: Sprint 01 UI Design System & Angular 21+ Components (Sub-tareas 1.1a Laura & 1.1b Sebastián)

**Feature Branch**: `feat/sprint-01-ui-design-system`  
**Created**: 2026-11-05  
**Status**: Approved  
**Input**: Diseños de Google Stitch (`projects/17511111020017948289`), Sub-tareas 1.1a (Laura) y 1.1b (Sebastián), y Tarea 2.1 del Sprint 01 (`apps/symbiolink-web-client/DESIGN.md`).

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Sistema de Tokens, 4 Temas `$jsonSchema` y Máquina de 5 Estados Visuales (Priority: P1 — Sub-tarea 1.1a Laura)

Como creador o visitante de SymbioLink, necesito que la aplicación aplique los tokens de diseño del sistema, soporte los 4 temas fundacionales validados con `$jsonSchema` (`minimal`, `dark`, `creator`, `professional`) y represente explícitamente los 5 estados visuales (`LOADING`, `LOADED`, `EMPTY`, `QUOTA_LOCKED_403`, `ERROR`).

**Why this priority**: Es la base visual y estructural sobre la que se construyen tanto el estudio privado (Zona B) como la fachada pública (Zona A).

**Independent Test**: Se verifica instanciando `ThemeEngineService` y cada uno de los componentes de estado (`SkeletonLoaderComponent`, `EmptyStateCardComponent`, `QuotaUpgradeModalComponent`, `ProblemDetailsBannerComponent`) junto con el contenedor `DashboardHomeContainerComponent` cambiando la señal `state()`.

**Acceptance Scenarios**:
1. **Given** un contenedor Smart en Angular 21+, **When** la señal `state()` cambia a cualquiera de los 5 valores (`LOADING`, `LOADED`, `EMPTY`, `QUOTA_LOCKED_403`, `ERROR`), **Then** el bloque `@switch` renderiza únicamente el componente Dumb correspondiente.
2. **Given** cualquiera de los 4 temas fundacionales (`minimal`, `dark`, `creator`, `professional`), **When** `ThemeEngineService` proyecta sus tokens, **Then** todos los colores cumplen el patrón hexadecimal `#RRGGBB` y generan el mapa de variables CSS `--theme-*` sin errores en SSR.

---

### User Story 2 - Onboarding Argon2id, Reclamo de `@username` y Catálogo de Temas (Priority: P1 — Sub-tarea 1.1a Laura)

Como nuevo usuario en `/auth`, quiero registrarme con correo y contraseña de alta entropía ($\ge 14$ caracteres), reclamar mi identificador `@username` viendo una vista previa inmediata, y en el estudio seleccionar entre los 4 temas filtrables por categoría (`MINIMAL`, `DARK`, `CREATOR`, `PROFESSIONAL`) con protección de cuota para temas PRO.

**Why this priority**: Cubre los Módulos 1 y 5 diseñados por Laura en el Hito 1 del Sprint 01.

**Independent Test**: Se verifica en `/auth` completando el formulario `RegisterFormComponent` / `LoginFormComponent` y en el selector `TemplateSelectorComponent` seleccionando un tema gratuito (`minimal`, `dark`) frente a uno PRO (`creator`, `professional`) bajo el Plan Básico.

**Acceptance Scenarios**:
1. **Given** el formulario de registro en `/auth`, **When** el usuario ingresa una contraseña de 14+ caracteres y un `@username` válido, **Then** el medidor de entropía marca estado seguro y `registerSubmitted` emite el comando tipado `RegisterCredentialsCommand`.
2. **Given** un usuario con plan `BASICO` en el catálogo de temas, **When** intenta aplicar el tema `creator` o `professional` (`isPremium: true`), **Then** el contenedor muestra el estado `QUOTA_LOCKED_403` mediante `QuotaUpgradeModalComponent`.

---

### User Story 3 - Selector Multi-Perfil 1:N, Editor Composite y Live Mobile Preview (Priority: P1 — Sub-tarea 1.1b Sebastián)

Como creador en `/dashboard`, quiero alternar entre mis perfiles o intentar crear uno nuevo (Módulo 2), gestionar y reordenar los nodos de mi árbol de enlaces (Módulo 3) y observar cada cambio reflejado al instante en el teléfono interactivo en vivo (Módulo 4).

**Why this priority**: Cubre los Módulos 2, 3 y 4 diseñados por Sebastián para el estudio del creador en Zona B.

**Independent Test**: Se verifica en `/dashboard` agregando, reordenando o eliminando un enlace en `LinkItemCardComponent` y comprobando que `LiveDevicePreviewComponent` actualiza su DOM inmediatamente.

**Acceptance Scenarios**:
1. **Given** un creador con Plan Básico (`1 / 1` perfiles), **When** pulsa `"Crear nuevo perfil"` en `ProfileSwitcherDropdownComponent`, **Then** el estudio presenta el bloqueo de cuota `QUOTA_LOCKED_403` sin permitir el alta excedente.
2. **Given** la lista de enlaces activos en el editor, **When** el creador agrega un enlace o cambia el orden, **Then** `LiveDevicePreviewComponent` refleja el nuevo árbol y el contador de cuota actualiza `activeLinks / maxActiveLinks`.

---

### User Story 4 - Fachada Pública SSR `/:username` y Estado Suspendido `410 Gone` (Priority: P1 — Sub-tarea 1.1b Sebastián)

Como visitante público que navega a `/:username` (ej. `/valeria.arch`), quiero leer el perfil renderizado en servidor con estética editorial silenciosa (`quiet-instrument`), enlaces verificados hacia `/go/:linkId`, metadatos OpenGraph + JSON-LD en `<head>`, o ver la pantalla de perfil no disponible (`noindex`) cuando la cuenta está suspendida (`/spam-account`).

**Why this priority**: Cubre el Módulo 8 (Zona A SSR) diseñado por Sebastián y las reglas de SEO híbrido de la Regla 01.

**Independent Test**: Se verifica navegando a `/valeria.arch` y a `/spam-account`, comprobando el `<h1>`, los nodos Composite (`SECTION`, `LINK`, `MEDIA_EMBED`, `SOCIAL_GROUP`), las etiquetas `<meta property="og:*">`, el script `application/ld+json` y la etiqueta `noindex` en perfiles suspendidos.

---

## Requirements *(mandatory)*

### Functional Requirements
- **FR-001**: `src/styles.css` DEBE declarar todos los design tokens del sistema (`--sl-*`) y utilidades base siguiendo `design-taste-frontend` (`accent-ladder` en Zona B y `quiet-instrument` en Zona A).
- **FR-002**: `ThemeEngineService` DEBE proveer los 4 temas fundacionales (`minimal`, `dark`, `creator`, `professional`) idénticos al seed de MongoDB (`06_symbiolink_template_mongo.js`) y convertir sus tokens en variables CSS `--theme-*`.
- **FR-003**: El sistema DEBE implementar los 4 componentes de estado no-cargado (`SkeletonLoaderComponent`, `EmptyStateCardComponent`, `QuotaUpgradeModalComponent`, `ProblemDetailsBannerComponent`) y el estado `LOADED` en todos los contenedores Smart.
- **FR-004**: El Módulo 1 (`/auth`) DEBE incluir `RegisterFormComponent`, `LoginFormComponent` y `AuthPageContainerComponent` con validación de entropía Argon2id ($\ge 14$ caracteres) y reclamo de `@username`.
- **FR-005**: El estudio (`/dashboard`) DEBE integrar `DashboardNavbarComponent`, `ProfileSwitcherDropdownComponent` (Módulo 2), `LinkCreateFormComponent` y `LinkItemCardComponent` (Módulo 3), `LiveDevicePreviewComponent` con `data-ui` (Módulo 4) y `TemplateSelectorComponent` (Módulo 5) dentro de `DashboardHomeContainerComponent`.
- **FR-006**: La fachada pública (`/:username`, Módulo 8) DEBE renderizarse en SSR (`RenderMode.Server`), inyectar OpenGraph + Schema.org JSON-LD, soportar cambio de tema en vivo y mostrar `SuspendedProfileNoticeComponent` con `robots="noindex, nofollow"` cuando el perfil está suspendido.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes
- **SC-001**: `yarn test` (Vitest) pasa al 100% verificando los 5 estados visuales, la proyección de los 4 temas `$jsonSchema`, los eventos semánticos de los componentes Dumb y la inyección SEO de la fachada pública.
- **SC-002**: `yarn build` compila sin errores ni warnings de presupuesto en Angular 21+ SSR/CSR.
- **SC-003**: `lint.mjs` e `inspect.mjs` de `design-taste-frontend` reportan **0 FAIL** en los 3 anchos (`1440px`, `768px`, `390px`) tanto para la fachada pública (`/:username`) como para el estudio (`/dashboard` con `--app`).
