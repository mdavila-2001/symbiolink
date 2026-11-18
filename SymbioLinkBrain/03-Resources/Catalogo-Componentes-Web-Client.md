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
updated: 2026-11-17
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
| `app-public-link-row` | `href`, `title`, `subtitle`, `meta`, `actionLabel`, `density` | — | renderizador de bloques, espejo, aviso suspendido |
| `app-template-card` | `template`, `availability`; salida `templateSelected` | `badge`, `button` | selector de temas |

## Organismos (`features/<feature>/components/`)
| Selector | Feature | Compone |
| :--- | :--- | :--- |
| `app-login-form`, `app-register-form` | auth | panel, badge, text-input, password-field, strength-meter, form-actions, button |
| `app-link-create-form` | link-editor | panel, badge, text-input, form-actions, button |
| `app-link-item-card` | link-editor | badge, button (más helpers `asStandardLink`, `asMediaEmbed`, `asSocialGroup`) |
| `app-profile-switcher-dropdown` | profiles | badge, select, button |
| `app-dashboard-navbar` | dashboard | brand, profile-switcher, badge, button, link-button (salidas `tabSelected`, `profileSelected`, `createProfileRequested`, `planChangeRequested`, `manageSubscriptionRequested`, `logoutRequested`) |
| `app-subscription-alert-banner` | dashboard | panel, badge, button (`role="status"`, avisos `PAST_DUE` y cancelación a fin de ciclo con `formatIsoDateOnly`) |
| `app-subscription-lifecycle-modal` | dashboard | panel, badge, button (confirmación en 2 pasos para cancelación `POST /plans/cancel` y reembolso `POST /payments/:id/refund`) |
| `app-admin-accounts-tab` | admin | badge, button, skeleton-loader, empty-state-card (tabla paginada de cuentas enmascaradas, suspensión/reactivación con confirmación) |
| `app-admin-templates-tab` | admin | badge, button, skeleton-loader, empty-state-card (catálogo, publicación PRO/Gratis y desactivación con confirmación) |
| `app-admin-plans-tab` | admin | badge, button (cuotas editables por tier `maxProfiles`/`maxActiveLinks` vía `PATCH /admin/plans/:tier/limits`, validación inline `T-04.11`) |
| `app-profile-details-form` | profiles | panel, avatar, file-input, text-input, button (detalles públicos + subida multipart WebP a MinIO y restauración `T-05.6`) |
| `app-social-links-editor` | profiles | panel, badge, select, text-input, button (máx. 8 redes `https://` ordenables con `Subir`/`Bajar`/`Eliminar` `T-05.8`) |
| `app-analytics-daily-chart` | analytics | — (gráfico comparativo CSS `--sl-*` + tabla accesible de serie diaria UTC `T-05.5`) |
| `app-analytics-top-links` | analytics | — (ranking descendente de enlaces por clics y participación porcentual `T-05.5`) |
| `app-template-selector` | themes | panel, tab-list, template-card |
| `app-live-device-preview` | live-preview | panel, link-button, avatar, public-link-row (modelo `toPreviewRows`, incl. espejo de redes sociales) |
| `app-composite-block-renderer` | public-profile | public-link-row (`@switch` por tipo de nodo incl. `SOCIAL_GROUP` con `target="_blank" rel="noopener noreferrer"`) |
| `app-public-profile-header`, `app-suspended-profile-notice` | public-profile | avatar, public-link-row |

View-states (`shared/components/view-states/`): `app-skeleton-loader`, `app-empty-state-card`, `app-problem-details-banner`, `app-quota-upgrade-modal`, todos sobre `panel`, `badge` y `button`.

## Contenedores Smart (`features/<feature>/containers/`)
`app-auth-page-container` (`/auth`, CSR), `app-dashboard-home-container` (`/dashboard`, CSR), `app-analytics-stats-container` (`/dashboard/stats`, CSR `RenderMode.Client` con presetes 7D/30D/Personalizado ≤90d y bloqueo `BASICO` por `advancedAnalytics`), `app-mock-checkout-page-container` (`/dashboard/payments/mock-checkout`, CSR), `app-admin-dashboard-container` (`/admin`, CSR protegido por `adminRoleGuard` con 3 pestañas y meta `noindex`) y `app-public-profile-page-container` (`/:username`, SSR con JSON-LD `mainEntity.sameAs` generado por `buildProfileJsonLd`). Cada uno mantiene su propio `@switch` de los 5 estados de vista.
