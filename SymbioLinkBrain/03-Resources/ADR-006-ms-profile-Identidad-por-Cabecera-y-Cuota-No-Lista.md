---
title: "ADR-006: ms-profile identifica la cuenta por cabecera del Gateway y responde 409 si la cuota aún no está proyectada"
type: adr
status: accepted
tags:
  - architecture/security
  - service/ms-profile
  - security/zero-trust
  - messaging/eventual-consistency
aliases:
  - "ADR-006"
date: 2026-11-06
updated: 2026-11-06
related:
  - "[[MOC-SymbioLink]]"
  - "[[Seguridad-Zero-Trust-y-Anti-IDOR]]"
  - "[[ADR-001-Perimetro-Docker-Zero-Trust-y-Storage-S3]]"
  - "[[ADR-005-Gateway-Redis-Fail-Closed-y-Layerbase]]"
  - "[[Spec-ms-profile-Fase-1-Alta-Inicial]]"
  - "[[Plan-ms-profile-Fase-1-Alta-Inicial]]"
---

# ADR-006: Identidad por cabecera del Gateway y cuota "no lista" en `ms-profile`

> [!IMPORTANT]
> `ms-profile` **no revalida el JWT**: confía en `X-Account-Id` / `X-User-Role` que inyecta el API Gateway. Si la proyección de cuota de la cuenta aún no existe, `POST /api/v1/profiles` responde `409 ERR_ENTITLEMENTS_NOT_READY_409` con `Retry-After`; nunca la inventa.

## Contexto
- El Gateway ya valida firma, `exp` y lista negra de `jti` ([[ADR-005-Gateway-Redis-Fail-Closed-y-Layerbase]]), **borra** cualquier `x-account-id`, `x-user-role` o `x-client-ip` que mande el cliente y añade los suyos (`apps/symbiolink-api-gateway/src/proxy/upstream-headers.ts`).
- Los microservicios solo se exponen en la red interna (`expose`, sin `ports`) según [[ADR-001-Perimetro-Docker-Zero-Trust-y-Storage-S3]].
- La cuota llega por evento (`identity.user.registered` → `profile.user-registered.queue`): hay una ventana de consistencia eventual en la que el usuario ya tiene JWT pero `ms-profile` aún no tiene su fila en `entitlements_projections`.

## Decisión
1. Un `GatewayIdentityFilter` de Spring Security lee `X-Account-Id` (UUID obligatorio) y `X-User-Role`; sin cabecera válida → `401` RFC 9457. No se usa `JWT_PUBLIC_KEY_PATH` en esta fase.
2. Solo el consumer escribe `entitlements_projections`. `CreateProfile` sin proyección → `409` `ERR_ENTITLEMENTS_NOT_READY_409` con `Retry-After: 5`; el frontend reintenta.
3. Decidido por el Product Owner en el `/clarify` del 2026-11-06 ([[Spec-ms-profile-Fase-1-Alta-Inicial]]).

## Consecuencias
**Positivas**
- Una sola validación criptográfica por petición; `ms-profile` no maneja claves.
- La cuota tiene una única fuente de verdad (`ms-plan` → evento); no hay valores por defecto que luego diverjan.

**Negativas / riesgos**
- Si alguien expone el puerto `8082` fuera de la red interna, cualquiera podría suplantar una cuenta. El perímetro de [[ADR-001-Perimetro-Docker-Zero-Trust-y-Storage-S3]] pasa a ser condición de seguridad de este servicio.
- El cliente debe manejar un `409` transitorio justo después del registro.

**Revisión:** si un servicio se despliega fuera de la red interna (p. ej. Coolify con puertos públicos), se reabre este ADR para añadir validación RS256 local.

## 🔗 Navegación
- [[Seguridad-Zero-Trust-y-Anti-IDOR]] · [[Plan-ms-profile-Fase-1-Alta-Inicial]] · [[Catalogo-Contratos-Endpoints-REST]] · [[MOC-SymbioLink]]
