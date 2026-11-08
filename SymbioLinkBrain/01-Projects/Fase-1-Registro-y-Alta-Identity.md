---
title: "Fase 1: Registro, Autenticación y Alta de Perfil"
type: project
status: active
tags:
  - project/fase-1
  - service/ms-identity
  - service/ms-profile
  - service/ms-plan
aliases:
  - "Fase 1"
  - "Registro e Identity"
date: 2026-10-16
updated: 2026-11-07
related:
  - "[[MOC-SymbioLink]]"
  - "[[Catalogo-Contratos-Endpoints-REST]]"
  - "[[Catalogo-Eventos-AMQP-RabbitMQ]]"
---

# 👤 Fase 1: Registro, Autenticación y Alta de Perfil (SymbioLink)

La **Fase 1** implementa la gestión de identidades, emisión de credenciales y la creación inicial del perfil de usuario.

---

## 🎯 Flujo de Negocio y Event Storming

1. **`RegisterAccount` (`POST /api/v1/auth/register`):**
   - Valida email no repetido en `identity_core.accounts`.
   - Genera hash criptoseguro Argon2id.
   - Persiste la cuenta y emite `UserRegisteredIntegrationEvent` mediante Transactional Outbox.
   - ✅ Implementado en Sprint 01 (`ms-identity`, Tarea 1.3): además de registro, incluye `login` (JWT RS256 + sesión de refresco, bloqueo tras 5 fallos), `refresh` (rotación con detección de reutilización) y `logout` (`jwt:blacklist:<jti>` en Redis); un relay publica el outbox en `symbiolink.events.topic`.
2. **Reacción Asíncrona en `ms-plan` (`[x]` completado en Sprint 01, Tarea 1.4):**
   - La cola `plan.user-registered.queue` (`UserRegisteredInboxConsumer` → `ProvisionBasicSubscriptionUseCase`) consume el evento y crea de forma idempotente una suscripción con plan `BASICO` ($0.00) junto al registro en `plan_infra.inbox_events`.
   - `GET /api/v1/plans/me` devuelve el plan y los derechos de la cuenta autenticada, o `409 ERR_SUBSCRIPTION_NOT_READY_409` con `Retry-After: 5` si el evento aún no fue consumido.
3. **Reacción Asíncrona en `ms-profile` (`[x]` completado en Sprint 01):**
   - La cola `profile.user-registered.queue` (`UserRegisteredListener` -> `ProvisionEntitlementsUseCase`) inicializa de forma idempotente la proyección de derechos con `max_profiles = 1` y `max_active_links = 5` junto al registro en `profile_infra.inbox_events`.
4. **`CreateProfile` (`POST /api/v1/profiles`, `[x]` completado en Sprint 01):**
   - El usuario solicita la creación de un perfil (`CreateProfileUseCase`).
   - Adquiere bloqueo pesimista (`LockModeType.PESSIMISTIC_WRITE`) en `profile_core.entitlements_projections` para certificar que no exceda su cuota (o responde `409 ERR_ENTITLEMENTS_NOT_READY_409` con `Retry-After: 5` si la proyección aún no llegó).
5. **`ClaimUsername` (`POST /api/v1/profiles/:id/claim-username`, `[x]` completado en Sprint 01):**
   - Verifica propiedad anti-IDOR por tupla `(id, accountId)` (`403 ERR_PROFILE_ACCESS_DENIED_403` uniforme) y asigna el slug único `@username` normalizado (`Username`), transicionando el perfil de `PENDING` a `ACTIVE` mediante el State Pattern (`ProfileState`).

> [!SUCCESS] Flujo verificado de punta a punta (2026-11-07)
> Los cinco pasos corren juntos con las imágenes reales y sin stubs: `node infra/scripts/verify-sprint-01-e2e.mjs` da 10/10 y el spec Playwright 5/5. Detalle en [[Guia-E2E-Local-Compose-Sprint-01]], [[ADR-014-Integracion-E2E-Proxy-SSR-ms-profile-en-Compose-y-Postgres-Desechable|ADR-014]] y [[Flujo-E2E-Sprint-01.canvas]].

---

## 🔗 Referencias Cruzadas
- [[MOC-SymbioLink]]
- [[Catalogo-Contratos-Endpoints-REST]]
- [[Catalogo-Eventos-AMQP-RabbitMQ]]
- [[Seguridad-Zero-Trust-y-Anti-IDOR]]
- `ms-plan` (Sprint 01): [[Spec-ms-plan-Fase-1-Aprovisionamiento]] · [[Plan-ms-plan-Fase-1-Aprovisionamiento]] · [[Tareas-ms-plan-Fase-1-Aprovisionamiento]] · [[ADR-007-ms-plan-Dominio-Inmutable-Strategy-e-Inbox-Idempotente]]
- `ms-identity` (Sprint 01): [[Spec-ms-identity-Fase-1-Autenticacion]] · [[Plan-ms-identity-Fase-1-Autenticacion]] · [[Tareas-ms-identity-Fase-1-Autenticacion]] · [[ADR-011-ms-identity-Argon2id-JWT-RS256-Blacklist-y-Outbox]]
- `ms-profile` (Sprint 01): [[Spec-ms-profile-Fase-1-Alta-Inicial]] · [[Plan-ms-profile-Fase-1-Alta-Inicial]] · [[Tareas-ms-profile-Fase-1-Alta-Inicial]] · [[ADR-013-ms-profile-Identidad-por-Cabecera-y-Cuota-No-Lista]]
