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
updated: 2026-11-17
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

- `GET /api/v1/admin/users`: `ms-identity` lista cuentas paginadas con correos enmascarados (`maskedEmail`) sin exponer hashes ni direcciones completas (`ListAccountsUseCase`).
- `PATCH /api/v1/admin/users/:id/suspend`:
  1. `ms-identity` marca la cuenta como `SUSPENDED` y revoca sus sesiones de refresco (prohibiendo la auto-suspensión con `409 ERR_CANNOT_SUSPEND_SELF_409`).
  2. Registra bloqueo por cuenta en Redis (`jwt:account:blocked:<id>`, TTL 900 s, ver [[ADR-017-Revocacion-de-Sesiones-por-Cuenta-en-Redis]]).
  3. Publica `identity.user.suspended` desde su Outbox hacia RabbitMQ.
  4. El API Gateway valida simultáneamente `jwt:blacklist:<jti>` y `jwt:account:blocked:<id>` en un único `EXISTS` en Redis y exige `ROLE_ADMIN` en `/api/v1/admin/**`.
  5. `ms-profile` consume `identity.user.suspended` idempotente en `profile.user-moderation.queue` y suspende todos los perfiles de la cuenta; la fachada pública SSR responde `404` con `X-Robots-Tag: noindex, nofollow`.
- `PATCH /api/v1/admin/users/:id/reactivate`:
  1. Marca la cuenta como `ACTIVE` y elimina `jwt:account:blocked:<id>` en Redis.
  2. Emite `identity.user.reactivated`.
  3. `ms-profile` reactiva exclusivamente los perfiles previamente suspendidos por moderación (respetando `PENDING`).

---

## 🎨 2. Gestión y Desactivación de Templates (`ResetTemplateToDefault`)

- Si un administrador detecta un fallo de diseño o retira un tema (`PATCH /api/v1/admin/templates/:id/deactivate`):
  1. `ms-template` emite `TemplateDeactivatedIntegrationEvent(templateId, fallbackThemeId: "minimal")`.
  2. `ms-profile` consume `template.deactivated` y `template.policy.changed` idempotentes en `profile.template-policy.queue` (`TemplatePolicyListener`, `ResetDeactivatedTemplateUseCase`, `AcknowledgeTemplatePolicyChangeUseCase`), apoyándose en el índice parcial `idx_profiles_theme_active` y el inbox `profile_infra.inbox_events`.
  3. Actualiza atómicamente `theme_id = 'minimal'` garantizando que ningún perfil quede con pantalla rota o estilos faltantes.

> [!NOTE] Estado Sprint 04 (2026-11-17)
> Moderación de cuentas (`ms-identity`, `api-gateway`, `ms-profile`), desactivación de plantillas (`ms-template`, `ms-profile`) y consola administrativa `/admin` (`web-client`, pestaña Niveles en modo solo lectura) están implementadas y verificadas E2E (`REST_E2E` y Playwright). La edición de cuotas `PATCH /api/v1/admin/plans/:tier/limits` (`T-04.11`) quedó asignada al [[Sprint-05-personalizacion-estadisticas-y-cierre|Sprint 05]].

---

## 🔗 Referencias Cruzadas
- [[MOC-SymbioLink]]
- [[Catalogo-Contratos-Endpoints-REST]]
- [[Catalogo-Eventos-AMQP-RabbitMQ]]
- [[Seguridad-Zero-Trust-y-Anti-IDOR]]
