---
title: "ADR-012: web-client — sesión con Signals, interceptores RFC 9457 y guard de ruta"
type: adr
status: accepted
tags:
  - architecture/frontend
  - frontend/angular
  - security/zero-trust
  - service/web-client
aliases:
  - "ADR-012"
date: 2026-11-07
updated: 2026-11-07
related:
  - "[[MOC-SymbioLink]]"
  - "[[ADR-006-Atomic-Design-Moleculas-y-Organismos-Web-Client]]"
  - "[[ADR-011-ms-identity-Argon2id-JWT-RS256-Blacklist-y-Outbox]]"
  - "[[ADR-005-Gateway-Redis-Fail-Closed-y-Layerbase]]"
  - "[[Spec-web-client-Tarea-2-2-Auth-HTTP]]"
  - "[[Estrategia-Frontend-Angular-SSR-CSR]]"
---

# ADR-012: `web-client` — sesión con Signals, interceptores RFC 9457 y guard de ruta

> [!IMPORTANT]
> El access token vive en memoria (Signals) y se espeja en `sessionStorage` **solo en el navegador**. La Zona A (`/:username`, SSR) nunca toca `window` ni el almacenamiento, y nada privado se renderiza en servidor.

## Contexto
El web client funcionaba con datos de demostración. `ms-identity` (ADR-011), `ms-plan` y `ms-profile` ya existen detrás del gateway, pero el gateway **no envía** `Access-Control-Allow-Credentials` (no hay cookies entre `:4200` y `:3000`), **no expone** `Retry-After` ni `Location` por CORS y sus propios errores no traen `code`, `timestamp` ni `traceId`. Además `ms-profile` solo ofrece `POST /profiles` y `POST /profiles/{id}/claim-username`.

## Decisión
1. **Sesión con Signals** (`AuthStateService`): estado `ANONYMOUS | AUTHENTICATED | REFRESHING`, Signals de solo lectura (`isAuthenticated`, `accessToken`, `accountId`, `userRole`…). Los claims (`sub`, `jti`, `role`, `exp`) se leen del JWT **sin verificar la firma**: la verificación es del gateway.
2. **Persistencia**: `sessionStorage` (sobrevive a un F5, muere con la pestaña) tras un `SessionStorageService` que comprueba `isPlatformBrowser` y tolera almacenamiento bloqueado. No se usa `localStorage` (menos exposición ante XSS) ni cookie (CORS sin credenciales).
3. **Renovación única**: `refreshSession()` comparte una sola promesa. Reutilizar un refresh token ya canjeado revoca toda la cadena en `ms-identity`, así que dos peticiones simultáneas jamás renuevan dos veces. Se renueva de forma proactiva cuando quedan < 30 s y, como red de seguridad, tras un 401 con **un único** reintento (`HttpContextToken`).
4. **Interceptores funcionales**: `jwtAuthInterceptor` añade el Bearer solo a rutas privadas del gateway (misma lista pública que el gateway: `POST /auth/{register,login,refresh}`, `GET /public/profiles/*`). `rfc9457ErrorInterceptor` convierte todo fallo en `Rfc9457ProblemError extends Error` (Sonar S6544), normalizando problem+json de los servicios, el cuerpo reducido del gateway (código sintético `ERR_GATEWAY_<status>`) y los fallos de red (`ERR_NETWORK_0`). Un 401 en `/auth/login|register|refresh` no renueva ni redirige.
5. **La UI decide en la fachada, no en el interceptor**: `WorkspaceFacadeService.recordProblem` traduce `403 ERR_PROFILE_QUOTA_403 | ERR_LINK_QUOTA_403 | ERR_TEMPLATE_QUOTA_403` a `QUOTA_LOCKED_403` y cualquier otro fallo a `ERROR`.
6. **Guards**: `authSessionGuard` protege `/dashboard` (`/auth?returnUrl=…`); `guestOnlyGuard` saca de `/auth` a quien ya tiene sesión. El `returnUrl` solo se acepta si es una ruta interna (`/…`, nunca `//…`).
7. **Onboarding encadenado**: `register → login → POST /profiles → claim-username → GET /plans/me`. Los `409 ERR_ENTITLEMENTS_NOT_READY_409` y `ERR_SUBSCRIPTION_NOT_READY_409` (carrera con el consumo de `identity.user.registered`) se reintentan hasta 3 veces esperando `Retry-After` o, si el navegador no puede leerlo, **5 s**.
8. **`Retry-After`/`Location`**: el gateway los expone en un PR aparte (#34, `Access-Control-Expose-Headers`); el cliente funciona con o sin él.
9. **Cuotas ilimitadas**: ms-plan envía `maxActiveLinks = -1`; el modelo usa `Number.POSITIVE_INFINITY` (los límites siguen funcionando con `>=`) y la UI muestra `∞`.
10. **Se elimina `view-state-inspector`** (molécula temporal del [[ADR-006-Atomic-Design-Moleculas-y-Organismos-Web-Client|ADR-006]] §8), su sección del showcase y la demo `upgradeToProPlan`/`registerAccountAndClaimUsername`.
11. **No se lee `HttpResponse.statusText`** (deprecado en Angular 22). El controlador de pruebas exige pasarlo en `flush`; se centraliza en `statusOf()` (`core/testing/http-fixtures.ts`).
12. **Contraseña**: el formulario exige 14 caracteres (política de la Tarea 2.1), más que los 8 del backend; no es un conflicto, solo una validación previa más estricta.

## Consecuencias
**Positivas**
- El flujo registro → plan BASICO → estudio → upgrade/downgrade → logout funciona con los servicios reales a través del gateway.
- Un token revocado (JTI blacklist) devuelve al usuario a `/auth` sin bucles de renovación.

**Negativas / deuda**
- `ms-profile` no tiene GET ni consume `profile.entitlements-changed.queue`: perfiles, enlaces y temas del dashboard siguen siendo de demostración y, tras un upgrade, `POST /profiles` aún aplica la cuota básica.
- `/:username` sigue con datos demo (el gateway enruta `GET /public/profiles/*` a `ms-profile`, que no lo implementa y exige `X-Account-Id`).
- Cookie HttpOnly para el refresh token (exige CORS con credenciales en el gateway) y verificación de email quedan para después.
- Mientras #34 no se fusione, el cliente asume 5 s de espera aunque el servidor pida 900 s (`423`).
- Un F5 con el access token caducado y el refresh vigente se resuelve en la primera petición (renovación proactiva), no al arrancar.

## Diferido
Perfiles/enlaces/temas por HTTP, `/:username` por HTTP, cookie de refresh, `ENTERPRISE` como destino de cambio de plan.

---
[[MOC-SymbioLink]] · [[Spec-web-client-Tarea-2-2-Auth-HTTP]] · [[ADR-011-ms-identity-Argon2id-JWT-RS256-Blacklist-y-Outbox]] · [[ADR-006-Atomic-Design-Moleculas-y-Organismos-Web-Client]]
