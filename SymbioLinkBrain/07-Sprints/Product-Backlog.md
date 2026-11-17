---
title: "Product Backlog de SymbioLink"
type: backlog
status: active
tags:
  - project/backlog
  - scrum/product-backlog
aliases:
  - "Product Backlog"
date: 2026-10-16
updated: 2026-11-17
sprint_length_days: 14
related:
  - "[[MOC-SymbioLink]]"
  - "[[Sprint-00-infraestructura-zero-trust-gateway]]"
  - "[[Sprint-01-identidad-planes-diseno-componentes]]"
  - "[[Sprint-02-fachada-publica-perfil-y-analitica]]"
  - "[[Sprint-03-cobro-suscripcion-y-capacidades-pro]]"
  - "[[Avance-Proyecto-01-Plataforma-Enlaces-Personales]]"
  - "[[Sprint-04-ciclo-de-vida-de-suscripcion-y-administracion]]"
  - "[[Sprint-05-personalizacion-estadisticas-y-cierre]]"
---

# 📋 Product Backlog de SymbioLink

> [!IMPORTANT]
> Solo el Product Owner ordena este backlog y fija el Product Goal. La skill `scrum-master` facilita y registra; no decide.

## 🎯 Product Goal
Construir e integrar el Walking Skeleton del MVP SymbioLink (LinkHub) conectando de extremo a extremo el Frontend SSR/CSR, API Gateway, 6 microservicios políglotas, RabbitMQ con Outbox/Inbox y persistencia aislada bajo estándares de Código Limpio y Zero-Trust.

## ⏱️ Parámetros de Sprint
- **Duración del sprint:** 14 días (`sprint_length_days: 14`).
- **Historial de velocidad:** Sprint 00: 10/10 pts (US-01 el 2026-11-01; US-02 cerrada el 2026-11-04, ver [[Sprint-00-infraestructura-zero-trust-gateway]]). Sprint 01: 18/18 pts completados el 2026-11-08: US-03 (8 pts), US-04 (5 pts) y US-05 (5 pts) todas `done` con integración E2E, Quality Gates y fusión en `dev` (ver [[Sprint-01-identidad-planes-diseno-componentes]]). Sprint 02: 26/26 pts completados el 2026-11-11: US-06 (5 pts), US-07 (8 pts), US-08 (5 pts) y US-09 (8 pts) todas `done` con runner E2E de 19 pasos y auditoría de Quality Gates aprobada (ver [[Sprint-02-fachada-publica-perfil-y-analitica]]). Sprint 03: 21/21 pts completados el 2026-11-17: US-10 (8 pts), US-11 (8 pts) y US-13 (5 pts) todas `done`, con runner E2E de 8 pasos y suites en verde ([[Sprint-03-cobro-suscripcion-y-capacidades-pro]]). Sprint 04: 18/18 pts el 2026-11-17: US-12 (5 pts), US-17 (5 pts) y US-16 (8 pts) `done`; el PO acreditó US-16 aunque `T-04.11` (límites de nivel) sigue abierta y pasa al Sprint 05 sin sumar puntos aparte ([[Sprint-04-ciclo-de-vida-de-suscripcion-y-administracion]]). Promedio histórico completado: 18,6 pts/sprint (93 pts en 5 sprints); promedio de los tres últimos sprints cerrados: 21,7 pts (26, 21 y 18).

## ✅ Definition of Done
Una historia está **Done** cuando cumple los puntos aplicables de la sección 6 de `AGENTS.md` (funciones <= 20 líneas, anti-IDOR, SonarQube 'A', recursos liberados en bloques finally/with, pruebas unitarias F.I.R.S.T.) y la nota correspondiente del vault está actualizada. El trabajo parcial cuenta como cero.

## 🧩 Épicas
- [[MVP-Walking-Skeleton-Blueprint]]
- [[Fase-0-Infraestructura-Zero-Trust]]
- [[Fase-1-Registro-y-Alta-Identity]]
- [[Fase-2-Personalizacion-Perfil-y-Bloques]]
- [[Fase-3-Gestion-de-Enlaces-y-Programacion]]
- [[Fase-4-Planes-y-Cuotas-Multi-Perfil]]
- [[Fase-5-Visita-Publica-SSR-y-Analiticas]]
- [[Fase-6-Administracion-Moderacion-y-Templates]]

## 📚 Backlog ordenado
| ID | Historia | Criterios de aceptación | Pts | Fase | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **US-01** | Infraestructura Zero-Trust, DDLs y Validador MongoDB | 5 DDLs ejecutados sin permisos en public; índices y $jsonSchema en Mongo; red interna y puertos aislados. | 5 | [[Fase-0-Infraestructura-Zero-Trust]] | `done` |
| **US-02** | API Gateway con Cadena de Responsabilidad y Proxy | CorsWhitelistMiddleware, RedisRateLimiter (60/min), JwtAuthGuard (JTI Blacklist) y ReverseProxyController nominal Express v5 (`/*path`). | 5 | [[Fase-0-Infraestructura-Zero-Trust]] | `done` |
| **US-03** | Registro, Autenticación y Outbox en `ms-identity` | RegisterAccount atómico con Outbox (Java 27, Argon2id); Login/Logout con revocación en Redis; Outbox Relay a RabbitMQ. | 8 | [[Fase-1-Registro-y-Alta-Identity]] | `done` |
| **US-04** | Aprovisionamiento Idempotente y Estrategia de Planes en `ms-plan` | Consumer Inbox idempotente; suscripción `BASICO` (\$0.00, 1 perfil, 5 links) por defecto; catálogo de 3 niveles (`BASICO`, `PRO` \$9.99/10 perfiles, `ENTERPRISE` \$29.99/20 perfiles y links ilimitados); Strategy Pattern; Upgrade/Downgrade REST y admin Django. | 5 | [[Fase-4-Planes-y-Cuotas-Multi-Perfil]] | `done` |
| **US-05** | Catálogo de Templates y Transacciones en `ms-template` | Builder y Prototype; CRUD templates; transacciones multi-doc con session.withTransaction() y outbox TTL. | 5 | [[Fase-2-Personalizacion-Perfil-y-Bloques]] | `done` |
| **US-06** | Procesamiento y Deduplicación Multimedia en `ms-media` | Magic numbers (2048 bytes), SHA-256 en chunks 64KB, conversión WebP (calidad 85) con Pillow y upload a MinIO. | 5 | [[Fase-2-Personalizacion-Perfil-y-Bloques]] | `done` |
| **US-07** | Núcleo de Perfil Multi-Perfil 1:N y Anti-IDOR en `ms-profile` | Agregado Profile, Composite de Links/Blocks, bloqueo pesimista en cuotas, política de downgrade y anti-IDOR `(id, accountId)`. | 8 | [[Fase-3-Gestion-de-Enlaces-y-Programacion]] | `done` |
| **US-08** | Ingesta 202 y Rollups Analíticos CQRS en `ms-analytics` | Ingesta asíncrona no bloqueante de clics/visitas 202 Accepted, upsert en rollups diarios y consulta O(1). | 5 | [[Fase-5-Visita-Publica-SSR-y-Analiticas]] | `done` |
| **US-09** | Frontend Web Angular SSR Público y Dashboard CSR | SSR en `/:username` con OpenGraph y JSON-LD; CSR en `/dashboard` con Signals, Dumb OnPush y modal de upgrade contextual. | 8 | [[Fase-5-Visita-Publica-SSR-y-Analiticas]] | `done` |
| **US-10** | Cobro de suscripción: checkout simulado (`PRO` y `ENTERPRISE` mensual), evento `payment.succeeded` y cierre del upgrade gratuito | Dado una cuenta BASICO, cuando elige PRO o ENTERPRISE mensual y completa el checkout, entonces su plan cambia por el evento; un cobro fallido deja `PAST_DUE` solo en planes pagados (gracia 7 días); el webhook no es público; otra cuenta recibe `404`. [[ADR-016-ms-payments-Servicio-Aparte-Checkout-Alojado-y-Webhook]] (`accepted`). | 8 | [[Fase-4-Planes-y-Cuotas-Multi-Perfil]] | `done` |
| **US-11** | Capacidades PRO: enlaces programados, ocultar marca y templates premium | Dado una cuenta PRO, cuando programa un enlace, oculta la marca o elige un template premium, entonces la fachada pública lo refleja; con plan BASICO recibe `403` y la UI abre el modal de upgrade. | 8 | [[Fase-3-Gestion-de-Enlaces-y-Programacion]] | `done` |
| **US-12** | Cancelación a fin de ciclo, expiración `PAST_DUE` (7 días), cascada de downgrade y aviso | Dado una cancelación voluntaria sin reembolso, el usuario conserva beneficios hasta fin de ciclo; si pasa 7 días en `PAST_DUE` o vence su ciclo, baja a `BASICO` restaurando marca visible, tema `minimal`, limpiando programaciones y dejando 5 enlaces activos sin borrar ninguno; `PAST_DUE` y cancelación programada se avisan en dashboard y diálogo interactivo. | 5 | [[Fase-4-Planes-y-Cuotas-Multi-Perfil]] | `done` |
| **US-13** | Panel y página pública con enlaces reales en `web-client` | Dado un creador autenticado, cuando gestiona sus enlaces en `/dashboard/links`, entonces se guardan en `ms-profile` y persisten al recargar; dado un visitante sin sesión, cuando abre `/:username`, entonces el SSR pinta el perfil y los enlaces de `GET /api/v1/public/profiles/:username`; un perfil inexistente o suspendido muestra el aviso y no datos de demostración. | 5 | [[Fase-5-Visita-Publica-SSR-y-Analiticas]] | `done` |
| **US-17** | Reembolso de suscripción (`REFUNDED`) por ventana de 2 días o prorrateo | Dado un usuario que pagó un plan superior (`PRO` / `ENTERPRISE`) y solicita devolución dentro de la ventana configurable (máx. 2 días), recibe reembolso del 100 %; pasado ese plazo se descuenta de forma prorrateada el tiempo transcurrido desde el pago (`amount * (30 - usedDays) / 30`); la UI recupera el pago vía `GET /api/v1/payments/latest` tras recarga y al aplicarse regresa a `BASICO` con cascada. | 5 | [[Fase-4-Planes-y-Cuotas-Multi-Perfil]] | `done` |
| **US-16** *(aceptada por el PO con `T-04.11` diferida al Sprint 05)* | Administración de cuentas, retiro de templates y niveles | Dado un `ROLE_ADMIN`, suspende o reactiva cuentas (`PATCH /api/v1/admin/users/:id/suspend`, `…/reactivate`) con bloqueo inmediato en Redis (`ADR-017`) y consola `/admin`; desactiva/publica templates con reset automático a `minimal`; `PATCH /api/v1/admin/plans/:tier/limits` y su edición UI (`T-04.11`) se completan en Sprint 05 (pestaña Niveles actual en modo lectura). | 8 | [[Fase-6-Administracion-Moderacion-y-Templates]] | `done` |

Estados: `idea` -> `refined` -> `ready` -> `in-sprint` -> `done`. `in-review`: el código está fusionado en `dev` pero falta aprobar o cerrar el alcance restante (hoy ninguna historia lo usa).

## Propuestas sin ordenar (brecha frente al enunciado)

> [!WARNING] Sin priorizar ni estimar
> Historias en estado `idea`, propuestas el 2026-11-14 a partir de [[Avance-Proyecto-01-Plataforma-Enlaces-Personales]]. No están en el backlog ordenado: el Product Owner decide si entran y dónde, y el equipo las estima en refinement. US-10 a US-13 están en la planificación del Sprint 03 ([[Sprint-03-cobro-suscripcion-y-capacidades-pro]]): US-13, propuesta aquí, entró al sprint por decisión del PO el 2026-11-14. US-14 a US-16 tienen borrador de planificación (sin aprobar) en [[Sprint-04-ciclo-de-vida-de-suscripcion-y-administracion]] y [[Sprint-05-personalizacion-estadisticas-y-cierre]], donde US-15 se divide en 15a, 15b y 15c.

| ID | Historia | Criterios de aceptación | Fase | Estado |
| :--- | :--- | :--- | :--- | :--- |
| **US-14** | Como creador quiero ver visitas, clics y mis enlaces más usados por período para saber qué funciona. `service/ms-analytics`, `frontend/angular` | **Dado** un perfil propio, **cuando** abro estadísticas, **entonces** veo visitas y clics de `GET /api/v1/analytics/profiles/:id/dashboard` con los enlaces ordenados por clics. **Dado** un período elegido, **entonces** el resumen se limita a ese rango (contrato de rango por definir en [[Catalogo-Contratos-Endpoints-REST]]). **Dado** un perfil ajeno, **entonces** `403`. | [[Fase-5-Visita-Publica-SSR-y-Analiticas]] | `idea` |
| **US-15** | Como creador quiero editar mi foto, nombre, descripción y elegir un template desde el panel para personalizar mi página. `service/ms-profile`, `service/ms-media`, `service/ms-template`, `frontend/angular` | **Dado** un creador autenticado, **cuando** sube una imagen válida, **entonces** se guarda vía `POST /api/v1/media/upload` y `PATCH /api/v1/profiles/:id/avatar`. **Cuando** edita nombre y descripción, **entonces** se guardan con `PATCH …/details`. **Cuando** elige un template del catálogo de `GET /api/v1/templates`, **entonces** se guarda con `PATCH …/template` y la página pública lo refleja. | [[Fase-2-Personalizacion-Perfil-y-Bloques]] | `idea` |
| **T-04.11** *(heredada de US-16)* | Como administrador quiero actualizar los límites `maxProfiles` y `maxActiveLinks` de cada nivel (`PATCH /api/v1/admin/plans/:tier/limits`) desde el panel `/admin` para ajustar cuotas sin redeploy. `service/ms-plan`, `frontend/angular` | Contrato en [[Catalogo-Contratos-Endpoints-REST]]: valida `tier` y valores positivos/`-1`, actualiza BD y publica `plan.entitlements.changed` por lotes; habilita edición en `AdminPlansTabComponent`. Trasladada al Sprint 05 conforme a cláusula de capacidad del Sprint 04. | [[Fase-4-Planes-y-Cuotas-Multi-Perfil]] | `ready` |

## Deuda técnica
| ID | Deuda | Estado actual | Objetivo y criterio de aceptación | Responsable |
| :--- | :--- | :--- | :--- | :--- |
| **DT-01** | Ingesta de visitas síncrona en `ms-analytics` (origen: US-08, `// shortcut:` en `AnalyticsService.recordVisit`) | `POST /api/v1/analytics/visits` valida, el gateway limita 10/min por IP y la visita y su rollup se escriben en una transacción **antes** de responder `202`. El pool de Postgres (máx. 10) queda expuesto a la ráfaga. | **Dado** un beacon válido, **cuando** llega a `POST /analytics/visits`, **entonces** se publica el evento a `analytics.visits.queue` (enlazada a `analytics.profile.visited`) y se responde `202` sin consultar la base; un consumidor idempotente (por `eventId`, inbox transaccional) escribe visita y rollup. Una caída de Postgres no cambia el `202`. Se mantiene el límite por IP del gateway. Se mide con un runner que dispare N visitas y verifique que la latencia del `202` no depende de la base. | Mario (opcional en Sprint 05, `T-05.S1`) |

> [!NOTE]
> Se acepta como deuda porque el MVP tiene poco tráfico y el límite por IP acota el abuso. Se paga antes de abrir el tráfico público real o cuando el pool de `ms-analytics` se sature. El conteo real de `unique_visitors` (hoy sin escribir) queda fuera de DT-01 y se estima aparte.

## 🔗 Navegación
- [[MOC-SymbioLink]]
- [[Sprints.base]]
