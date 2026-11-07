---
title: "Gobernanza: Constitución de UI Stitch (borrador del PR #23)"
type: concept
status: draft
tags:
  - architecture/governance
  - frontend/angular
  - design/stitch
aliases:
  - "Constitución UI Stitch"
date: 2026-11-05
updated: 2026-11-05
related:
  - "[[MOC-SymbioLink]]"
  - "[[Sprint-01-UI-Plan]]"
  - "[[Estrategia-Frontend-Angular-SSR-CSR]]"
  - "[[01-frontend-angular-ssr-csr]]"
  - "[[00-constitucion-arquitecto]]"
---

> [!WARNING] Borrador sin autoridad normativa
> Movida desde `.specify/memory/constitution.md` (PR #23). Resume las reglas `00` a `09` y **no tiene precedencia sobre `.agents/rules/*.mdc` ni sobre `CLAUDE.md`** (ante conflicto mandan ellos). Cita una skill `design-taste-frontend` que no está en el catálogo de `.agents/skills/`. Navegación: [[Sprint-01-UI-Plan]] · [[MOC-SymbioLink]].

# SymbioLink Constitution (`.specify/memory/constitution.md`)

Esta Constitución sintetiza las reglas inmutables de arquitectura, calidad, diseño y seguridad del monorepo **SymbioLink** (`.agents/rules/00` a `09` y `design-taste-frontend`). Tiene precedencia absoluta sobre cualquier cambio de código.

---

## Principios Fundamentales

### I. Arquitectura Angular 21+ Standalone, Signals y Separación Smart/Dumb (INNEGOCIABLE)
- **100% Standalone:** Prohibido el uso de `NgModule` o `CommonModule`.
- **Smart Containers (`containers/`):** Únicos autorizados a inyectar servicios de fachada/estado y declarar la máquina de estados exhaustiva `ViewState = 'LOADING' | 'LOADED' | 'EMPTY' | 'QUOTA_LOCKED_403' | 'ERROR'` renderizada con `@switch (state())`.
- **Dumb Components (`components/`):** Obligatorio `changeDetection: ChangeDetectionStrategy.OnPush`, entradas con `input()` / `input.required<T>()` y salidas semánticas con `output<T>()`. Prohibido `@Input()`, `@Output()`, `HttpClient` o emitir booleanos crudos para control de flujo.

### II. Aislamiento de Renderizado Híbrido (Zona A SSR vs Zona B CSR)
- **Zona A (`/:username`):** Renderizado en servidor obligatorio (`RenderMode.Server`), inyección dinámica de metadatos OpenGraph (`og:title`, `og:description`, `og:image`, `og:url`), datos estructurados Schema.org JSON-LD (`ProfilePage` / `Person`), y directiva `<meta name="robots" content="noindex, nofollow">` cuando el perfil está suspendido (`410 Gone`).
- **Zona B (`/auth/**`, `/dashboard/**`):** Renderizado exclusivo en cliente (`RenderMode.Client`) con `<meta name="robots" content="noindex, nofollow">`.

### III. Clean Code, Tipado Estricto y SonarQube Zero-Warnings (Reglas 00, 06 y 09)
- **Cero `any` y cero `null`:** Tipado estricto con uniones discriminadas (`BioLinkNode`, `ViewState`) y tipos explícitos.
- **Límites de función:** Máximo **20 líneas efectivas** por función/método, máximo **3 parámetros posicionales**, complejidad cognitiva $\le 8$, cero ternarios anidados y cero flags booleanos como parámetros.
- **Nomenclatura (Regla 09):** Archivos TypeScript en `kebab-case` con sufijo de rol (`<name>.<role>.ts`: `.component.ts`, `.service.ts`, `.model.ts`, `.spec.ts`).

### IV. Estándar Visual Anti-Slop (`design-taste-frontend`)
- **Zona A (`/:username` — `quiet-instrument`):** Un único `<h1>` en primera pantalla, titulares $\le 2$ líneas, texto corrido $\ge 16\text{px}$, cero eyebrows, cero numeración `01/02/03`, cero gradientes, cero sombras en reposo, cero fuentes monospace fuera de `<code>`.
- **Zona B (`/dashboard/**` — `accent-ladder` + `open-plane`):** Sidebar de `240px` sobre plano `#F6F7F9`, tarjetas blancas con borde tranquilo `#DCE0E8`, acento `#2546F0` en marcas pequeñas y tintes pálidos `#EEF2FF`, previsualizador móvil marcado con `data-ui`.

### V. Zonas Protegidas y Blast Radius Acotado
- Ningún cambio de frontend en esta especificación puede alterar contratos de base de datos en `infra/database/`, código de `symbiolink-api-gateway`, ni agregar dependencias externas no autorizadas en `package.json`.

---

**Versión:** 1.0.0 | **Ratificada:** 2026-11-05 | **Última Enmienda:** 2026-11-05
