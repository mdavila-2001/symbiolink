---
title: "Catálogo de componentes del web-client"
type: reference
status: permanent
tags:
  - frontend/angular
  - design/atomic-design
  - ui-ux/components
aliases:
  - "Catálogo de componentes"
  - "Design system web-client"
date: 2026-11-07
updated: 2026-11-07
related:
  - "[[MOC-SymbioLink]]"
  - "[[ADR-006-Atomic-Design-Moleculas-y-Organismos-Web-Client]]"
  - "[[Modulos-UI-Stitch-Angular]]"
  - "[[Estrategia-Frontend-Angular-SSR-CSR]]"
  - "[[Sprint-01-identidad-planes-diseno-componentes]]"
---

# Catálogo de componentes del web-client

Inventario del design system de `apps/symbiolink-web-client` por nivel atómico. Cada componente tiene una sección en la galería `/dev/ui` (solo en desarrollo) y su captura se genera con `tools/capture-atoms.mjs`. Las decisiones están en [[ADR-006-Atomic-Design-Moleculas-y-Organismos-Web-Client]].

## Átomos (`shared/components/atoms/`)
`button`, `link-button`, `avatar`, `spinner`, `badge`, `chip`, `tab-list`, `text-input`, `number-input`, `textarea`, `select`, `checkbox`, `radio-group`, `switch`, `file-input`, `date-input` (con `date-picker-dialog`), `phone-input` y el interno `field-shell`. Estados comunes: primary, secondary, tertiary, hover, focus visible, disabled, invalid con mensaje y loading que bloquea el clic.

## Moléculas (`shared/components/molecules/`)
| Selector | Entradas y salidas | Compone | Consumidores |
| :--- | :--- | :--- | :--- |
| `app-panel` | `title`, `description`, `tone` (default, subtle, warning, danger); ranuras `actions` y `footer` | — | formularios, selector de temas, espejo, view-states |
| `app-page-header` | `title`, `subtitle`; ranura de acciones | — | auth, dashboard |
| `app-brand` | `name`, `homeLink` | `RouterLink` | auth, navbar |
| `app-form-actions` | `align` (start, end, between) | — | login, registro, crear enlace |
| `app-password-field` | `value`, `revealed`, `fieldId`, `label`, `hint`, `error`, `disabled`, `autocomplete` | `text-input`, `button` | login, registro |
| `app-password-strength-meter` | `password`, `minLength` | modelo `passwordStrengthLevel` | registro |
| `app-view-state-inspector` | `current`; salida `viewStateSelected` | `chip` | navbar (temporal) |
| `app-public-link-row` | `href`, `title`, `subtitle`, `meta`, `actionLabel`, `density` | — | renderizador de bloques, espejo, aviso suspendido |
| `app-template-card` | `template`, `availability`; salida `templateSelected` | `badge`, `button` | selector de temas |

## Organismos (`features/<feature>/components/`)
| Selector | Feature | Compone |
| :--- | :--- | :--- |
| `app-login-form`, `app-register-form` | auth | panel, badge, text-input, password-field, strength-meter, form-actions, button |
| `app-link-create-form` | link-editor | panel, badge, text-input, form-actions, button |
| `app-link-item-card` | link-editor | badge, button (más helpers `asStandardLink`, `asMediaEmbed`, `asSocialGroup`) |
| `app-profile-switcher-dropdown` | profiles | badge, select, button |
| `app-dashboard-navbar` | dashboard | brand, profile-switcher, badge, view-state-inspector, link-button |
| `app-template-selector` | themes | panel, tab-list, template-card |
| `app-live-device-preview` | live-preview | panel, link-button, avatar, public-link-row (modelo `toPreviewRows`) |
| `app-composite-block-renderer` | public-profile | public-link-row (`@switch` por tipo de nodo) |
| `app-public-profile-header`, `app-suspended-profile-notice` | public-profile | avatar, public-link-row |

View-states (`shared/components/view-states/`): `app-skeleton-loader`, `app-empty-state-card`, `app-problem-details-banner`, `app-quota-upgrade-modal`, todos sobre `panel`, `badge` y `button`.

## Contenedores Smart (`features/<feature>/containers/`)
`app-auth-page-container` (`/auth`, CSR), `app-dashboard-home-container` (`/dashboard`, CSR) y `app-public-profile-page-container` (`/:username`, SSR con JSON-LD generado por `buildProfileJsonLd`). Cada uno mantiene su propio `@switch` de los 5 estados de vista.
