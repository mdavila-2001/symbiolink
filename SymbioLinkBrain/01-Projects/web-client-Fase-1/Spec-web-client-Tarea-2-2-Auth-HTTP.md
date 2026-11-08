---
title: "Spec: web-client Tarea 2.2 — Sesión reactiva, interceptores, guard e integración con la API"
type: spec
status: accepted
tags:
  - project/sprint-01
  - project/fase-1
  - frontend/angular
  - service/web-client
  - sdd/spec
aliases:
  - "Spec web-client Tarea 2.2"
  - "Tarea 2.2"
date: 2026-11-07
updated: 2026-11-07
owner: "Marcelo"
related:
  - "[[MOC-SymbioLink]]"
  - "[[Plan-web-client-Tarea-2-2-Auth-HTTP]]"
  - "[[Tareas-web-client-Tarea-2-2-Auth-HTTP]]"
  - "[[ADR-012-web-client-Sesion-con-Signals-Interceptores-RFC-9457-y-Guard]]"
  - "[[ADR-006-Atomic-Design-Moleculas-y-Organismos-Web-Client]]"
  - "[[Estrategia-Frontend-Angular-SSR-CSR]]"
  - "[[Sprint-01-identidad-planes-diseno-componentes]]"
---

# Spec: web-client Tarea 2.2

## 🎯 Objetivo
Conectar `apps/symbiolink-web-client` (Angular 22, zoneless) con los backends reales **a través del gateway** (`:3000`): `ms-identity` (registro, login, refresh, logout), `ms-plan` (`GET /plans/me`, `upgrade`, `downgrade`) y `ms-profile` (crear perfil y reclamar `@username`), sobre los componentes de la [[ADR-006-Atomic-Design-Moleculas-y-Organismos-Web-Client|Tarea 2.1]]. Es el último eslabón del flujo E2E de la Tarea 3.1.

> [!IMPORTANT]
> Los contratos salen del **código** de cada servicio (no de las notas): ver [[ADR-012-web-client-Sesion-con-Signals-Interceptores-RFC-9457-y-Guard]]. `ms-profile` solo expone `POST /profiles` y `POST /profiles/{id}/claim-username` (sin GET), así que perfiles, enlaces y temas del dashboard siguen con datos de demostración.

## 👤 Historias

### HU-W1 (P1) — Sesión reactiva
- **AC-1.1** *Given* un visitante anónimo, *When* inicia sesión con un JWT RS256 válido, *Then* `AuthStateService` expone `isAuthenticated()`, `accountId()`, `userRole()`, `accessToken()` y `refreshToken()` (Signals) y la sesión sobrevive a un F5 (`sessionStorage`, solo en navegador). *When* cierra sesión, *Then* se llama a `POST /auth/logout`, las Signals se limpian y `sessionStorage` queda vacío, incluso si el servidor falla.
- **AC-1.2** El render de servidor (Zona A `/:username`) **nunca** toca `window` ni `sessionStorage`.

### HU-W2 (P1) — Interceptores
- **AC-2.1** *Given* una sesión, *When* se llama a `/plans/me` o `/profiles`, *Then* se añade `Authorization: Bearer`. *When* se llama a `/auth/login|register|refresh`, `GET /public/profiles/*` o una URL ajena a la API, *Then* **no** se añade. Si al token le quedan < 30 s se renueva antes de enviar (una sola renovación compartida).
- **AC-2.2** Todo fallo HTTP se rechaza con `Rfc9457ProblemError` (`instanceof Error`) que conserva `type, title, status, detail, instance, code, timestamp, traceId` y `retryAfterSeconds`; los errores del gateway (sin `code`) y de red (`ERR_NETWORK_0`) se normalizan al mismo contrato.
- **AC-2.3** *Given* un 401 en ruta protegida (token revocado o caducado), *Then* se renueva la sesión y se reintenta **una vez**; si no se puede, se limpia la sesión y se navega a `/auth?returnUrl=…`. Un 401 en `/auth/login|register|refresh` **no** renueva ni redirige.

### HU-W3 (P1) — Guard
- **AC-3.1** *Given* un visitante sin sesión, *When* abre `/dashboard`, *Then* `authSessionGuard` devuelve un `UrlTree` a `/auth?returnUrl=%2Fdashboard`; con sesión devuelve `true`. `guestOnlyGuard` manda a `/dashboard` a quien ya tiene sesión y abre `/auth`.

### HU-W4 (P1) — Contenedores conectados
- **AC-4.1** *Given* el formulario de registro, *When* se envía, *Then* el contenedor pasa por `LOADING` y encadena `register → login → POST /profiles → claim-username → GET /plans/me` (reintentando hasta 3 veces los `409 ..._NOT_READY_409`, con `Retry-After` o 5 s) y navega a `/dashboard` (o al `returnUrl` interno). Un `returnUrl` externo o con `//` se ignora.
- **AC-4.2** *Given* un `409 ERR_EMAIL_ALREADY_EXISTS_409`, `401 ERR_INVALID_CREDENTIALS_401` o `423 ERR_ACCOUNT_LOCKED_423`, *Then* el contenedor pasa a `ERROR` y el banner muestra el `ProblemDetails` real (`code` y `traceId`).
- **AC-4.3** *Given* un `403` con código de cuota (`ERR_PROFILE_QUOTA_403`, `ERR_LINK_QUOTA_403`, `ERR_TEMPLATE_QUOTA_403`), *Then* el estado es `QUOTA_LOCKED_403` con el modal de upgrade.
- **AC-4.4** En el estudio: al abrir se carga el plan real; "Pasar al Plan Pro" / "Volver al Plan Básico" llaman a `POST /plans/upgrade|downgrade` y actualizan cabecera y cuotas (`-1` se muestra como `∞`); "Cerrar sesión" llama a `POST /auth/logout` y vuelve a `/auth`.

## 🚫 Fuera de alcance
Perfiles, enlaces y temas reales (no hay GET en `ms-profile` y `ms-template` no está en el compose), `/:username` por HTTP, cookie HttpOnly de refresh, verificación de email, la molécula `view-state-inspector` (se **elimina**, tal como preveía el ADR-006 §8).

## ✅ Aclaraciones resueltas (PO, 2026-11-07)
1. Implementa Marcelo; Mario y SerresLegend revisan.
2. Rama apilada sobre `feat/web-client-atoms` (#25) con merge de #26 (el prompt asumía que #26 contenía #25; no es así).
3. Sesión: Signals en memoria + `sessionStorage` solo en navegador.
4. El gateway expone `Retry-After` y `Location` en un PR aparte (#34).

---
[[MOC-SymbioLink]] · [[Plan-web-client-Tarea-2-2-Auth-HTTP]] · [[Tareas-web-client-Tarea-2-2-Auth-HTTP]]
