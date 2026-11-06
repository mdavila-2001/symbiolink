---
title: "Fase 1: Registro, Autenticación y Alta de Perfil"
type: project
status: active
tags:
  - project/fase-1
  - service/ms-identity
  - service/ms-profile
aliases:
  - "Fase 1"
  - "Registro e Identity"
date: 2026-10-16
updated: 2026-11-06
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
2. **Reacción Asíncrona en `ms-plan`:**
   - La cola `plan.user-registered.queue` consume el evento y crea una suscripción con plan `BASICO` ($0.00).
3. **Reacción Asíncrona en `ms-profile` (`[x]` completado en Sprint 01):**
   - La cola `profile.user-registered.queue` (`UserRegisteredListener` -> `ProvisionEntitlementsUseCase`) inicializa de forma idempotente la proyección de derechos con `max_profiles = 1` y `max_active_links = 5` junto al registro en `profile_infra.inbox_events`.
4. **`CreateProfile` (`POST /api/v1/profiles`, `[x]` completado en Sprint 01):**
   - El usuario solicita la creación de un perfil (`CreateProfileUseCase`).
   - Adquiere bloqueo pesimista (`LockModeType.PESSIMISTIC_WRITE`) en `profile_core.entitlements_projections` para certificar que no exceda su cuota (o responde `409 ERR_ENTITLEMENTS_NOT_READY_409` con `Retry-After: 5` si la proyección aún no llegó).
5. **`ClaimUsername` (`POST /api/v1/profiles/:id/claim-username`, `[x]` completado en Sprint 01):**
   - Verifica propiedad anti-IDOR por tupla `(id, accountId)` (`403 ERR_PROFILE_ACCESS_DENIED_403` uniforme) y asigna el slug único `@username` normalizado (`Username`), transicionando el perfil de `PENDING` a `ACTIVE` mediante el State Pattern (`ProfileState`).

---

## 🔗 Referencias Cruzadas
- [[MOC-SymbioLink]]
- [[Catalogo-Contratos-Endpoints-REST]]
- [[Catalogo-Eventos-AMQP-RabbitMQ]]
- [[Seguridad-Zero-Trust-y-Anti-IDOR]]
- `ms-profile` (Sprint 01): [[Spec-ms-profile-Fase-1-Alta-Inicial]] · [[Plan-ms-profile-Fase-1-Alta-Inicial]] · [[Tareas-ms-profile-Fase-1-Alta-Inicial]] · [[ADR-006-ms-profile-Identidad-por-Cabecera-y-Cuota-No-Lista]]
