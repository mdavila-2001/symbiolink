---
title: "Catálogo de componentes de web-client"
type: spec
status: permanent
tags:
  - frontend/angular
  - design/atomic-design
  - ui-ux/components
aliases:
  - "Catálogo UI"
date: 2026-11-06
updated: 2026-11-06
related:
  - "[[MOC-SymbioLink]]"
  - "[[ADR-006-Atomic-Design-Moleculas-y-Organismos-Web-Client]]"
  - "[[Modulos-UI-Stitch-Angular]]"
  - "[[Estrategia-Frontend-Angular-SSR-CSR]]"
---

# Catálogo de componentes de web-client

Raíz: `apps/symbiolink-web-client/src/app/`. Vista en vivo: `/dev/ui` (solo desarrollo). Decisiones en [[ADR-006-Atomic-Design-Moleculas-y-Organismos-Web-Client]].

## Átomos (`shared/components/atoms/`)
`button`, `link-button`, `avatar`, `badge`, `chip`, `spinner`, `text-input`, `textarea`, `number-input`, `phone-input`, `date-input`, `date-picker-dialog`, `file-input`, `select`, `checkbox`, `radio-group`, `switch`, `tab-list`, `field-shell`.

## Moléculas (`shared/components/molecules/`)
| Selector | Carpeta | Zona | Función |
| :--- | :--- | :--- | :--- |
| `app-panel` | `panel` | B | Contenedor con cabecera, acciones y pie; tonos default/subtle/warning/danger. |
| `app-page-header` | `page-header` | B | Único `h1` con subtítulo y acciones. |
| `app-brand` | `brand` | B | Marca con enlace opcional. |
| `app-form-actions` | `form-actions` | B | Fila de botón primario y secundario. |
| `app-password-field` | `password-field` | B | Campo con alternar visibilidad. |
| `app-password-strength-meter` | `password-strength-meter` | B | `role=meter`, niveles 0-4. |
| `app-reorder-handle` | `reorder-handle` | B | Subir/Bajar con estados de extremo. |
| `app-template-card` | `template-card` | B | Tarjeta de tema: active/available/locked. |
| `app-view-state-inspector` | `view-state-inspector` | B | Chips para los 5 estados. |
| `app-public-link-button` | `public-link-button` | A | Fila pública `<a href>` SSR sobre `--theme-*`. |

## Organismos y view-states
| Selector | Carpeta (bajo `features/`) | Zona |
| :--- | :--- | :--- |
| `app-login-form`, `app-register-form` | `auth/components/` | B |
| `app-link-create-form`, `app-link-item-card` | `link-editor/components/` | B |
| `app-profile-switcher-dropdown` | `profiles/components/` | B |
| `app-dashboard-navbar` | `dashboard/components/` | B |
| `app-template-selector` | `themes/components/` | B |
| `app-live-device-preview` | `live-preview/components/` | B |
| `app-public-profile-header`, `app-composite-block-renderer`, `app-suspended-profile-notice` | `public-profile/components/` | A |
| skeleton-loader, empty-state-card, problem-details-banner, quota-upgrade-modal | `shared/components/view-states/` | A/B |

## Containers
`auth-page-container`, `dashboard-home-container`, `public-profile-page-container` en `features/<feature>/containers/<kebab>/`.

## Diferido
Ver la sección «Diferido» de [[ADR-006-Atomic-Design-Moleculas-y-Organismos-Web-Client]].
