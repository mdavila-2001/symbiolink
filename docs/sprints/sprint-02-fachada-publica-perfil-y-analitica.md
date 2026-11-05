# Sprint 02: Perfil, Enlaces, Fachada Pública y Analítica

> **Estado: borrador de planificación, no es un compromiso.** El Sprint Goal, el alcance y los puntos los fija el Product Owner en el planning.
>
> **Sprint Goal propuesto:** Un usuario autenticado gestiona su perfil y sus enlaces, y su fachada pública `/:username` se visita y registra analítica.
>
> **Periodo tentativo:** 2026-11-16 al 2026-11-29 (14 días, sprints consecutivos)  
> **Capacidad / Equipo:** por definir en el planning  
> **Puntos Comprometidos:** 0 (pendiente)  
> **Estado:** `planned`

---

## 1. Estado de entrada (evidencia al 2026-11-05, día 4 de 14 del Sprint 01)

- **Sprint 00:** 10/10 pts. La US-02 se cerró el 2026-11-04, tres días después del fin del sprint.
- **Sprint 01:** 0/18 pts Done. En `dev` no hay código de US-03, US-04 ni US-05, y no existen ramas remotas de trabajo para esas historias. Puede haber trabajo local sin subir.
- **Diseño UX/UI:** ya existe. Laura lo diseñó y Sebastián lo está revisando (confirmado por el Product Owner el 2026-11-05). No hay entregable en el repositorio; el handoff sigue comprometido para el Día 6 del Sprint 01 (2026-11-07).
- **Velocidad:** un solo sprint cerrado, sin historial suficiente. No se emite pronóstico.

Lo que el Sprint 01 no cierre el 2026-11-15 entra al Sprint 02 antes que cualquier historia nueva.

---

## 2. Candidatos del Sprint Backlog

| ID | Historia / Alcance | Pts (backlog) | Depende de | Servicio / Componente |
| :--- | :--- | :---: | :--- | :--- |
| **US-07** | Núcleo de Perfil Multi-Perfil 1:N y Anti-IDOR: Composite de enlaces y bloques, cuotas con bloqueo pesimista, política de downgrade | 8 | US-03, US-04 y el consumer de `ms-profile` del Sprint 01 | `apps/symbiolink-ms-profile` |
| **US-09** | SSR público `/:username` (OpenGraph, JSON-LD) y Dashboard CSR de enlaces | 8 | Gateway (hecho), `ms-identity`, `ms-profile`, `ms-template` | `apps/symbiolink-web-client` |
| **US-08** | Ingesta `202 Accepted` y rollups diarios CQRS | 5 | Ruta pública del gateway (hecha) | `apps/symbiolink-ms-analytics` |
| **US-06** | Magic numbers, SHA-256, WebP y MinIO | 5 | MinIO local | `apps/symbiolink-ms-media` |

Techo elegible sin dividir historias: 26 pts. No es una propuesta de compromiso.

### División propuesta (a refinar antes del planning)

US-07 y US-09 son mayores que media iteración y parte de su alcance ya aparece en la "US-05 (Fase 1)" del Sprint 01. Se propone partirlas. Los puntos de cada porción se estiman en refinement.

- **US-07a, gestión de enlaces:** `POST /api/v1/profiles/:id/links`, `PATCH …/links/:linkId`, `…/activate`, `…/deactivate`, `PUT …/links/reorder`, `DELETE …/links/:linkId`.
- **US-07b, detalles y bloques:** `PATCH /api/v1/profiles/:id/details`, `POST …/blocks`, `PATCH …/template`.
- **US-07c, lectura pública y downgrade:** `GET /api/v1/public/profiles/:username`.
- **US-09a, fachada SSR y beacon:** `POST /api/v1/analytics/visits`.
- **US-09b, dashboard CSR del editor de enlaces:** consume US-07a.

La programación de enlaces y `HideBranding` dependen de planes PRO y quedan fuera salvo que el Product Owner los incluya.

---

## 3. Riesgos y dependencias

1. **Sprint 01 subestimado (estimación, no dato).** La "US-05 (Fase 1)" de 5 pts reúne diseño, catálogo de `ms-template`, núcleo inicial de `ms-profile` y componentes Angular.
2. **Revisión del diseño.** El diseño existe y Sebastián lo está revisando. El riesgo restante es que la revisión cambie tokens o componentes después de que arranque el trabajo Angular del Día 7.
3. **Concentración de trabajo.** La US-03 y la revisión recaen en pocas personas; el reparto del Sprint 02 debe equilibrarse en planning.
4. **Contrato de JWT.** El gateway exige RS256 con `sub`, `jti`, `role` y `exp` y lee la lista negra en `jwt:blacklist:<jti>`. `iss` y `aud` siguen pendientes. El cliente Java de Redis puede necesitar SNI explícito para `rediss://`.
5. **Calidad sin CI.** El CI no corre por facturación. SonarQube local solo existe para el gateway.
6. **Deuda del Sprint 00:** rotar credenciales de Layerbase, `iss`/`aud`, `trust proxy` y endpoint de readiness.
7. **US-06 y US-08 son independientes** del Sprint 01 y absorben holgura sin bloquear la ruta principal.

---

## 4. Decisiones del Product Owner (2026-11-05)

Tomadas:

- US-07 y US-09 se dividen en el backlog antes del planning. Falta ejecutarlo en refinement, con puntos por porción.
- Qué pasa del Sprint 01 al Sprint 02 si sigue sin código se decide en el daily del 2026-11-09.
- El diseño ya existe (Laura) y Sebastián lo revisa; no hay bloqueo externo.
- Se replica SonarQube local en los demás servicios. Falta fijar si va en el Sprint 01 o al cierre.

Pendientes:

- Aprobar o cambiar el Sprint Goal propuesto.
- Incluir US-06 y US-08 como holgura o diferirlas.

---

## 5. Hitos

El desglose por hito y responsable se completa en el planning. Hito 3 candidato (Días 13-14): flujo E2E *Registro → Login JWT → crear enlace → visita a `/:username` → métrica visible en el dashboard*, con los Quality Gates de la sección 6 de `CLAUDE.md` y SonarQube Rating A por servicio tocado.

---

## 6. Definition of Done

La del [Product Backlog](../../SymbioLinkBrain/07-Sprints/Product-Backlog.md): puntos aplicables de la sección 6 de `CLAUDE.md` y nota del vault actualizada. El trabajo parcial cuenta como cero.
