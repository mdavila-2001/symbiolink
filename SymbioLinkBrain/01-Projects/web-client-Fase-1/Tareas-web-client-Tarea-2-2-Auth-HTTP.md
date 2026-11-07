---
title: "Tareas: web-client Tarea 2.2 — Sesión reactiva, interceptores, guard e integración con la API"
type: project
status: done
tags:
  - project/sprint-01
  - project/fase-1
  - frontend/angular
  - service/web-client
  - sdd/tasks
aliases:
  - "Tareas web-client Tarea 2.2"
date: 2026-11-07
updated: 2026-11-07
owner: "Marcelo"
related:
  - "[[Spec-web-client-Tarea-2-2-Auth-HTTP]]"
  - "[[Plan-web-client-Tarea-2-2-Auth-HTTP]]"
  - "[[ADR-012-web-client-Sesion-con-Signals-Interceptores-RFC-9457-y-Guard]]"
  - "[[Sprint-01-identidad-planes-diseno-componentes]]"
---

# Tareas: web-client Tarea 2.2

## Definition of Done común
`yarn test --watch=false` y `yarn build` en verde (0 errores, 0 avisos); `node infra/scripts/check-infra-guardrails.mjs` en 10/10; funciones ≤ 20 líneas; cero `any`; commits `<type>(web-client): …` sin atribución.

## Mapa de hitos
| Hito | Commit | Estado |
| :--- | :--- | :--- |
| A | merge de #26 · `feat(web-client): add typed auth, plan and profile api models and the api base url token` | ✅ |
| B | `feat(web-client): add signal-based auth state with ssr-safe session storage` | ✅ |
| C | `feat(web-client): add the jwt and rfc 9457 http interceptors` | ✅ |
| D | `feat(web-client): guard the dashboard and register the http client with interceptors` | ✅ |
| E | `feat(web-client): load the real account plan and onboarding through the facade` | ✅ |
| F | `feat(web-client): wire the auth and dashboard containers to the api and drop the view-state inspector` | ✅ |
| G | `docs(brain): record ADR-012 and the web-client task 2.2 spec, plan and tasks` | ✅ |

## Hitos
- [x] **A** Modelos (`auth-session`, `problem-details`, `plan`, `profile-api`, `retry-after`), `API_BASE_URL`, `apiBaseUrl` por entorno.
- [x] **B** `SessionStorageService` (SSR-safe), `AuthApiClient`, `AuthStateService` (Signals, renovación única).
- [x] **C** `jwtAuthInterceptor`, `rfc9457ErrorInterceptor`, `public-routes`, `session-expiry`.
- [x] **D** `authSessionGuard`, `guestOnlyGuard`, `provideHttpClient` y rutas protegidas.
- [x] **E** `PlanApiClient`, `ProfileApiClient`, `retryWhileNotReady` y las operaciones de la fachada.
- [x] **F** Contenedores `auth` y `dashboard`, navbar (`planChangeRequested`, `logoutRequested`), `∞` en cuotas, retirada del inspector.
- [x] **G** Spec, Plan, Tareas, [[ADR-012-web-client-Sesion-con-Signals-Interceptores-RFC-9457-y-Guard]], canvas, MOC, Sprint 01, catálogo de componentes y estrategia frontend.
- [ ] **G.2** PR del gateway #34 (`Access-Control-Expose-Headers`), independiente.

## Evidencia
623 tests Vitest en 77 archivos (479 heredados de #25/#26 tras el merge, más los de la Tarea 2.2), `ng build` sin avisos, guardrails 10/10.

**E2E en Chrome real** (Playwright; gateway con #34, `ms-identity`, `ms-plan` y RabbitMQ/Redis/Postgres del compose; `ms-profile` sustituido por un stub que respeta su contrato, incluido el `409 ERR_ENTITLEMENTS_NOT_READY_409` con `Retry-After`): 18/18 comprobaciones — guard con `returnUrl`, onboarding completo con reintento del 409, plan real, upgrade/downgrade (`∞` en Pro), F5 conserva la sesión, logout, banner `ERR_EMAIL_ALREADY_EXISTS_409`, `ERR_INVALID_CREDENTIALS_401`, `423` con `Retry-After: 900` legible desde el navegador y token revocado → `/auth?returnUrl=%2Fdashboard`.

---
[[Spec-web-client-Tarea-2-2-Auth-HTTP]] · [[Plan-web-client-Tarea-2-2-Auth-HTTP]] · [[MOC-SymbioLink]]
