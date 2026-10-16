---
title: "Fase 6: Administración, Moderación Global y Ciclo de Templates"
type: project
status: active
tags:
  - project/fase-6
  - admin/moderation
  - service/ms-template
  - patterns/cascade-reset
aliases:
  - "Fase 6"
  - "Administración y Moderación"
date: 2026-10-16
updated: 2026-10-16
related:
  - "[[MOC-SymbioLink]]"
  - "[[Catalogo-Contratos-Endpoints-REST]]"
  - "[[Catalogo-Eventos-AMQP-RabbitMQ]]"
  - "[[Seguridad-Zero-Trust-y-Anti-IDOR]]"
---

# 🛡️ Fase 6: Administración, Moderación Global y Ciclo de Templates

La **Fase 6** proporciona las herramientas de control perimetral para operadores y administradores del sistema (`ROLE_ADMIN`).

---

## 🛑 1. Moderación y Suspensión de Cuentas

- `PATCH /api/v1/admin/users/:id/suspend`:
  1. `ms-identity` marca la cuenta como `SUSPENDED`.
  2. Publica `UserSuspendedIntegrationEvent` a RabbitMQ.
  3. El API Gateway revoca las sesiones activas en Redis.
  4. `ms-profile` consume el evento y suspende todos los perfiles asociados a la cuenta.
  5. La fachada pública SSR responde inmediatamente `404/410` con `noindex`.
- `PATCH /api/v1/admin/users/:id/reactivate`:
  1. Marca la cuenta como `ACTIVE`.
  2. Emite `UserReactivatedIntegrationEvent`.
  3. `ms-profile` reactiva los perfiles previamente suspendidos.

---

## 🎨 2. Gestión y Desactivación de Templates (`ResetTemplateToDefault`)

- Si un administrador detecta un fallo de diseño o retira un tema (`PATCH /api/v1/admin/templates/:id/deactivate`):
  1. `ms-template` emite `TemplateDeactivatedIntegrationEvent(templateId, fallbackThemeId: "minimal")`.
  2. `ms-profile` utiliza el índice parcial `idx_profiles_theme_active` para encontrar en <2 ms todos los perfiles que usaban ese tema.
  3. Actualiza atómicamente `theme_id = 'minimal'` garantizando que ningún perfil quede con pantalla rota o estilos faltantes.

---

## 🔗 Referencias Cruzadas
- [[MOC-SymbioLink]]
- [[Catalogo-Contratos-Endpoints-REST]]
- [[Catalogo-Eventos-AMQP-RabbitMQ]]
- [[Seguridad-Zero-Trust-y-Anti-IDOR]]
