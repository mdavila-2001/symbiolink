---
title: "Plan: web-client Tarea 2.2 — Sesión reactiva, interceptores, guard e integración con la API"
type: project
status: accepted
tags:
  - project/sprint-01
  - project/fase-1
  - frontend/angular
  - service/web-client
  - sdd/plan
aliases:
  - "Plan web-client Tarea 2.2"
date: 2026-11-07
updated: 2026-11-07
owner: "Marcelo"
branch: "feat/web-client-auth-http-integration"
related:
  - "[[Spec-web-client-Tarea-2-2-Auth-HTTP]]"
  - "[[Tareas-web-client-Tarea-2-2-Auth-HTTP]]"
  - "[[ADR-012-web-client-Sesion-con-Signals-Interceptores-RFC-9457-y-Guard]]"
  - "[[01-frontend-angular-ssr-csr]]"
  - "[[Catalogo-Componentes-Web-Client]]"
---

# Plan: web-client Tarea 2.2

## Resumen
Capa `core/` nueva sobre los componentes de la Tarea 2.1: modelos tipados → `AuthStateService` → interceptores funcionales → guards → fachada con las operaciones de cuenta → cableado de los dos contenedores. Flujo: [[Flujo-Autenticacion-web-client-Tarea-2-2.canvas]].

## Contexto técnico
| Tema | Decisión |
| :--- | :--- |
| Angular | 22.2 zoneless, `strict` + `strictTemplates`, Vitest (`ng test`) con `HttpTestingController`. |
| HTTP | `provideHttpClient(withFetch(), withInterceptors([jwtAuthInterceptor, rfc9457ErrorInterceptor]))`; `API_BASE_URL` desde `environment.apiBaseUrl` (`/api/v1` en producción, `http://localhost:3000/api/v1` en desarrollo). |
| Estado | Solo Signals (`signal`, `computed`); sin `BehaviorSubject`. |
| SSR | `SessionStorageService` comprueba `isPlatformBrowser`; `/auth` y `/dashboard` son `RenderMode.Client`. |
| Errores | `Rfc9457ProblemError extends Error`; `normalizeProblem` unifica servicios, gateway y red. |
| Archivos | `kebab-case` + sufijo de rol (`*.service.ts`, `*.interceptor.ts`, `*.guard.ts`, `*.client.ts`). |

## Constitution Check
- [x] Standalone + OnPush; Dumb sin `HttpClient` (solo los contenedores llaman a la fachada) · [x] cero `any` (type guards sobre `unknown`) · [x] funciones ≤ 20 líneas y ≤ 3 parámetros · [x] constantes para rutas, códigos y márgenes (sin números mágicos) · [x] el código nunca lee `HttpResponse.statusText` (deprecado en Angular 22).
- **Desviación:** el formulario conserva 14 caracteres mínimos de contraseña (política de UI de la Tarea 2.1), más estricta que los 8 del backend.

## Diseño
- **`AuthStateService`**: sesión `ANONYMOUS | AUTHENTICATED | REFRESHING`; `establishSession` lee los claims (`sub`, `jti`, `role`, `exp`) sin verificar la firma (eso es del gateway); renovación *single-flight* porque reutilizar un refresh ya canjeado revoca toda la cadena en `ms-identity` ([[ADR-011-ms-identity-Argon2id-JWT-RS256-Blacklist-y-Outbox]]).
- **Interceptores**: `jwtAuthInterceptor` (Bearer solo en rutas privadas + renovación proactiva < 30 s) y `rfc9457ErrorInterceptor` (normaliza, renueva y reintenta una vez ante 401, o expira la sesión). La decisión visual la toma la fachada.
- **Fachada**: `recordProblem`, `signIn`, `completeOnboarding`, `loadAccountPlan`/`syncAccountPlan`, `changePlan`, `signOut`; los 409 "aún no listo" se reintentan con `retryWhileNotReady`.
- **Contenedores**: `submitting` + `LOADING`/`ERROR`; `returnUrl` solo interno; navbar con `planChangeRequested` y `logoutRequested`.

## Blast Radius
Solo `apps/symbiolink-web-client` y el vault, más un PR aparte de una línea de CORS en el gateway (#34). Se eliminan `view-state-inspector` (molécula, su sección del showcase y de `tools/capture-atoms.mjs`), `upgradeToProPlan` y `registerAccountAndClaimUsername` (demo).

## Riesgos
| Riesgo | Mitigación |
| :--- | :--- |
| Refrescos concurrentes revocan la cadena | Promesa única + un solo reintento por petición (`HttpContextToken`). |
| El navegador no lee `Retry-After` hasta fusionar #34 | Valor por defecto de 5 s. |
| `maxActiveLinks = -1` | `Number.POSITIVE_INFINITY` en el modelo y `∞` en pantalla (`quotaLimitLabel`). |
| `ms-profile` sin GET ni consumo de `entitlements-changed` | Perfiles demo; tras un upgrade `POST /profiles` aún aplica la cuota básica (deuda en el ADR). |

---
[[Spec-web-client-Tarea-2-2-Auth-HTTP]] · [[Tareas-web-client-Tarea-2-2-Auth-HTTP]] · [[MOC-SymbioLink]]
