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
updated: 2026-11-13
sprint_length_days: 14
related:
  - "[[MOC-SymbioLink]]"
  - "[[Sprint-00-infraestructura-zero-trust-gateway]]"
  - "[[Sprint-01-identidad-planes-diseno-componentes]]"
  - "[[Sprint-02-fachada-publica-perfil-y-analitica]]"
  - "[[Sprint-03-cobro-suscripcion-y-capacidades-pro]]"
---

# 📋 Product Backlog de SymbioLink

> [!IMPORTANT]
> Solo el Product Owner ordena este backlog y fija el Product Goal. La skill `scrum-master` facilita y registra; no decide.

## 🎯 Product Goal
Construir e integrar el Walking Skeleton del MVP SymbioLink (LinkHub) conectando de extremo a extremo el Frontend SSR/CSR, API Gateway, 6 microservicios políglotas, RabbitMQ con Outbox/Inbox y persistencia aislada bajo estándares de Código Limpio y Zero-Trust.

## ⏱️ Parámetros de Sprint
- **Duración del sprint:** 14 días (`sprint_length_days: 14`).
- **Historial de velocidad:** Sprint 00: 10/10 pts (US-01 el 2026-11-01; US-02 cerrada el 2026-11-04, ver [[Sprint-00-infraestructura-zero-trust-gateway]]). Sprint 01: 18/18 pts completados el 2026-11-08: US-03 (8 pts), US-04 (5 pts) y US-05 (5 pts) todas `done` con integración E2E, Quality Gates y fusión en `dev` (ver [[Sprint-01-identidad-planes-diseno-componentes]]). Sprint 02 activo con 26 pts comprometidos ([[Sprint-02-fachada-publica-perfil-y-analitica]]). Sprint 03 en planificación con 21 pts propuestos ([[Sprint-03-cobro-suscripcion-y-capacidades-pro]]); con menos de 3 sprints cerrados no hay historial suficiente para un forecast. Promedio histórico completado: 14 pts/sprint.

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
| **US-06** | Procesamiento y Deduplicación Multimedia en `ms-media` | Magic numbers (2048 bytes), SHA-256 en chunks 64KB, conversión WebP (calidad 85) con Pillow y upload a MinIO. | 5 | [[Fase-2-Personalizacion-Perfil-y-Bloques]] | `in-sprint` |
| **US-07** | Núcleo de Perfil Multi-Perfil 1:N y Anti-IDOR en `ms-profile` | Agregado Profile, Composite de Links/Blocks, bloqueo pesimista en cuotas, política de downgrade y anti-IDOR `(id, accountId)`. | 8 | [[Fase-3-Gestion-de-Enlaces-y-Programacion]] | `in-sprint` |
| **US-08** | Ingesta 202 y Rollups Analíticos CQRS en `ms-analytics` | Ingesta asíncrona no bloqueante de clics/visitas 202 Accepted, upsert en rollups diarios y consulta O(1). | 5 | [[Fase-5-Visita-Publica-SSR-y-Analiticas]] | `in-sprint` |
| **US-09** | Frontend Web Angular SSR Público y Dashboard CSR | SSR en `/:username` con OpenGraph y JSON-LD; CSR en `/dashboard` con Signals, Dumb OnPush y modal de upgrade contextual. | 8 | [[Fase-5-Visita-Publica-SSR-y-Analiticas]] | `in-sprint` |
| **US-10** | Cobro de suscripción: checkout simulado, evento `payment.succeeded` y cierre del upgrade gratuito | Dado una cuenta BASICO, cuando elige PRO y completa el checkout, entonces su plan cambia por el evento; un cobro fallido deja `PAST_DUE` solo en planes pagados; el webhook no es público; otra cuenta recibe `404`. Requiere aceptar [[ADR-016-ms-payments-Servicio-Aparte-Checkout-Alojado-y-Webhook]]. | 8 | [[Fase-4-Planes-y-Cuotas-Multi-Perfil]] | `refined` |
| **US-11** | Capacidades PRO: enlaces programados, ocultar marca y templates premium | Dado una cuenta PRO, cuando programa un enlace, oculta la marca o elige un template premium, entonces la fachada pública lo refleja; con plan BASICO recibe `403` y la UI abre el modal de upgrade. | 8 | [[Fase-3-Gestion-de-Enlaces-y-Programacion]] | `refined` |
| **US-12** | Cascada reactiva de downgrade y aviso de pago vencido | Dado un downgrade a BASICO, entonces la marca vuelve a visible, el tema premium pasa a `minimal`, se limpian las programaciones y quedan 5 enlaces activos sin borrar ninguno; una suscripción `PAST_DUE` se avisa en el dashboard. | 5 | [[Fase-4-Planes-y-Cuotas-Multi-Perfil]] | `refined` |

Estados: `idea` -> `refined` -> `ready` -> `in-sprint` -> `done`.

## 🔗 Navegación
- [[MOC-SymbioLink]]
- [[Sprints.base]]
