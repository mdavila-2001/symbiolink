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
3. **Reacción Asíncrona en `ms-profile`:**
   - La cola `profile.user-registered.queue` inicializa la proyección de derechos con `max_profiles = 1` y `max_active_links = 5`.
4. **`CreateProfile` (`POST /api/v1/profiles`):**
   - El usuario solicita la creación de un perfil.
   - Adquiere bloqueo pesimista en `entitlements_projections` para certificar que no exceda su cuota.
5. **`ClaimUsername` (`POST /api/v1/profiles/:id/claim-username`):**
   - Asigna el slug único `@username`, transicionando el perfil de `PENDING` a `ACTIVE`.

---

## 🔗 Referencias Cruzadas
- [[MOC-SymbioLink]]
- [[Catalogo-Contratos-Endpoints-REST]]
- [[Catalogo-Eventos-AMQP-RabbitMQ]]
- [[Seguridad-Zero-Trust-y-Anti-IDOR]]
- `ms-plan` (Sprint 01): [[Spec-ms-plan-Fase-1-Aprovisionamiento]] · [[Plan-ms-plan-Fase-1-Aprovisionamiento]] · [[Tareas-ms-plan-Fase-1-Aprovisionamiento]] · [[ADR-007-ms-plan-Dominio-Inmutable-Strategy-e-Inbox-Idempotente]]
- `ms-identity` (Sprint 01): [[Spec-ms-identity-Fase-1-Autenticacion]] · [[Plan-ms-identity-Fase-1-Autenticacion]] · [[Tareas-ms-identity-Fase-1-Autenticacion]] · [[ADR-011-ms-identity-Argon2id-JWT-RS256-Blacklist-y-Outbox]]
