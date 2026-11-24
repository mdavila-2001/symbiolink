---
title: "MOC Maestro: Plataforma SymbioLink"
type: moc
status: active
tags:
  - architecture/moc
  - system/symbiolink
  - pkm/index
aliases:
  - "MOC-SymbioLink"
  - "SymbioLink Master Index"
date: 2026-10-16
updated: 2026-11-17
related:
  - "[[00-constitucion-arquitecto]]"
  - "[[07-obsidian-segundo-cerebro]]"
---
# 🧠 MOC Maestro: Plataforma SymbioLink (Segundo Cerebro)

Bienvenido al centro neurálgico del conocimiento y memoria técnica de **SymbioLink**. Este Map of Content (MOC) es el punto de partida oficial para cualquier agente de IA o ingeniero de software antes de planificar, refactorizar o codificar en el monorepo.

> [!NOTE]
> Este vault representa la **memoria persistente oficial** de los agentes. Para prevenir alucinaciones o pérdida de contexto, toda decisión de diseño y contrato entre servicios debe validarse y registrarse aquí.

---

## 🏛️ 1. Constitución y Reglas de Gobernanza (`.agents/rules/`)

| Regla | Archivo de Regla | Ámbito de Aplicación | Enfoque Arquitectónico |
| :--- | :--- | :--- | :--- |
| **00** | [[00-constitucion-arquitecto]] | Global | SOLID, Clean Code, Anti-Sobreingeniería (KISS/YAGNI), RFC 9457, Memoria PKM |
| **01** | [[01-frontend-angular-ssr-csr]] | `apps/symbiolink-web-client` | Angular 21+, Signals, Smart vs Dumb, SSR `/:username` |
| **02** | [[02-java-spring-ddd-hexagonal]] | `apps/symbiolink-ms-identity`, `symbiolink-ms-profile`, `symbiolink-ms-payment` | DDD Hexagonal, Composite Pattern, Anti-IDOR, `@Version` |
| **03** | [[03-python-django-clean]] | `apps/symbiolink-ms-plan`, `symbiolink-ms-media` | Clean Python, Magic Numbers, SHA-256, Pillow WebP, MinIO |
| **04** | [[04-node-nestjs-gateway-eda]] | `apps/symbiolink-api-gateway`, `symbiolink-ms-template`, `symbiolink-ms-analytics` | Redis Rate Limit/JTI, MongoDB Multi-Doc, CQRS Rollup |
| **05** | [[05-persistencia-seguridad-db]] | `**/*.sql`, `infra/**/*` | Database-per-Service, Schemas aislados, `gen_random_uuid()` |
| **06** | [[06-calidad-sonarqube-zero-warnings]] | Global | SonarQube Rating A, Cero warnings, Criptoseguridad |
| **07** | [[07-obsidian-segundo-cerebro]] | `SymbioLinkBrain/**/*` | Zettelkasten + P.A.R.A., Wikilinks, Canvas, Protocolo PKM |
| **08** | [[08-framework-cli-scaffolding]] | `apps/**/*`, `packages/**/*` | Scaffolding CLI seguro (`ng`, `nest`, `startapp`), confinamiento de path, reestructuración limpia |
| **09** | [[09-convenciones-codigo]] | `apps/**/*`, `packages/**/*`, `infra/**/*` | Nomenclatura de archivos (Java Pascal, Python/SQL snake, TS kebab + rol), casing por lenguaje, `.editorconfig` |

---

## 📂 2. Navegación P.A.R.A.

### 🎯 2.1. Proyectos y Fases Activas (`01-Projects/`)
- [[MVP-Walking-Skeleton-Blueprint]]: **Guía Maestra y Blueprint de Ejecución del MVP Walking Skeleton (5 Oleadas)**.
- [[Avance-Proyecto-01-Plataforma-Enlaces-Personales]]: **Matriz Final de Cumplimiento (13/13 requisitos, 6/6 criterios técnicos, 9/9 servicios)** y guion de defensa académica frente al enunciado.
- [[Fase-0-Infraestructura-Zero-Trust]]: Docker Compose, redes bridge aisladas, RabbitMQ definitions y MinIO.
- [[Fase-1-Registro-y-Alta-Identity]]: Registro de cuentas Argon2id, Transactional Outbox y creación inicial de perfil.
  - `ms-plan` Fase 1 (spec-kit): [[Spec-ms-plan-Fase-1-Aprovisionamiento]] · [[Plan-ms-plan-Fase-1-Aprovisionamiento]] · [[Tareas-ms-plan-Fase-1-Aprovisionamiento]]
  - `ms-plan` Fase 4 (cambio de plan, outbox y relay): [[Spec-ms-plan-Fase-4-Cambio-de-Plan]]
  - `ms-identity` Fase 1 (spec-kit): [[Spec-ms-identity-Fase-1-Autenticacion]] · [[Plan-ms-identity-Fase-1-Autenticacion]] · [[Tareas-ms-identity-Fase-1-Autenticacion]]
  - `ms-profile` Fase 1 (spec-kit): [[Spec-ms-profile-Fase-1-Alta-Inicial]] · [[Plan-ms-profile-Fase-1-Alta-Inicial]] · [[Tareas-ms-profile-Fase-1-Alta-Inicial]]
- [[Fase-2-Personalizacion-Perfil-y-Bloques]]: Subida WebP a MinIO, árbol Composite de bloques y selección de temas.
  - `ms-media` Fase 2 (US-06): [[Spec-ms-media-Fase-2-Procesamiento-Multimedia]]: hitos A a F hechos (procesamiento, GIF, persistencia por perfil, endpoint, imagen Docker y prueba local con MinIO a través del gateway), pendiente G.
- [[Guia-Crear-ms-payments-Spring-Boot]]: **Propuesta**: guía para crear `ms-payments` (servicio aparte, Spring Boot) y su DDL `07_symbiolink_payments_db.sql` (dinero en centavos, webhooks idempotentes, sin `DELETE` en pagos).
- [[Fase-3-Gestion-de-Enlaces-y-Programacion]]: CRUD de enlaces, reordenamiento drag-and-drop y programación de fechas.
- [[Fase-4-Planes-y-Cuotas-Multi-Perfil]]: Licenciamiento 1:N, pool de capacidades PRO y cascada reactiva de downgrade.
- [[Fase-5-Visita-Publica-SSR-y-Analiticas]]: Fachada Angular SSR `/:username`, redirección `/go/:linkId` 302 y rollups O(1).
- [[Fase-6-Administracion-Moderacion-y-Templates]]: Panel ADMIN, suspensión en cascada y reseteo preventivo de temas.
- [[Sprint-01-UI-Spec]] · [[Sprint-01-UI-Plan]] · [[Sprint-01-UI-Tasks]]: Spec, plan y tareas de la UI del Sprint 01 (sub-tareas 1.1a y 1.1b, PR #23).
- `web-client` Tarea 2.2 (spec-kit): [[Spec-web-client-Tarea-2-2-Auth-HTTP]] · [[Plan-web-client-Tarea-2-2-Auth-HTTP]] · [[Tareas-web-client-Tarea-2-2-Auth-HTTP]]
- Sprint 02 (Completado 26/26 pts): [[Sprint-02-fachada-publica-perfil-y-analitica]]

### 🏛️ 2.2. Áreas de Especialidad Técnica (`02-Areas/`)
- [[Arquitectura-Microservicios-DDD]]: Bounded Contexts, Core/Generic/Supporting y patrones GoF.
- [[Seguridad-Zero-Trust-y-Anti-IDOR]]: Aislamiento de puertos, JTI blacklist en Redis y tupla obligatoria `(id, accountId)`.
- [[Estrategia-Frontend-Angular-SSR-CSR]]: Aislamiento de Zona A (SSR público) vs Zona B (CSR privado) y componentes OnPush.
- [[Persistencia-Multi-Schema-SQL-NoSQL]]: Aislamiento `*_core`/`*_infra`, bloqueo pesimista en cuotas y `$jsonSchema`.
- [[Mensajeria-Event-Driven-RabbitMQ]]: Topología AMQP, Transactional Outbox y Dead Letter Exchange (DLX).
- [[Diseno-Simple-Anti-Sobreingenieria-Ponytail]]: Equilibrio pragmático entre SOLID, Clean Code y KISS/YAGNI sin sobreingeniería.
- [[Gobernanza-Scaffolding-CLI-Frameworks]]: Estándares de generación y scaffolding seguro con CLIs (`ng`, `nest`, `startapp`).
- [[Gobernanza-Convenciones-Codigo]]: Matriz de nomenclatura de archivos, casing políglota, nombres de tests y formato `.editorconfig`.
- [[Gobernanza-Constitucion-UI-Stitch]]: Borrador (sin precedencia sobre las reglas `.agents/rules`) con el resumen de reglas de UI del PR #23.

### 📚 2.3. Recursos, Contratos y Especificaciones (`03-Resources/`)
- [[Especificacion-DDL-Bases-de-Datos]]: Arquitectura de datos para las 5 bases relacionales NeonDB y MongoDB Atlas.
- [[Catalogo-Contratos-Endpoints-REST]]: Especificación completa de los 28 endpoints HTTP expuestos en el API Gateway.
- [[Catalogo-Eventos-AMQP-RabbitMQ]]: Matriz de exchanges, colas, routing keys y contratos JSON de eventos.
- [[ADR-001-Perimetro-Docker-Zero-Trust-y-Storage-S3]]: Perímetro Docker expose-only, perfiles, Neon Storage como S3 principal y script de verificación.
- [[ADR-002-Topologia-AMQP-Declarativa-y-Usuarios-Dev]]: Topología RabbitMQ cargada al arranque, DLQ sin ciclo y permisos del usuario de servicio.
- [[ADR-003-Rol-DML-de-Aplicacion-y-Nomenclatura-BD]]: Rol DML por servicio (`<svc>_app_user`), `search_path` por rol y nomenclatura `symbiolink_*_db`.
- [[ADR-004-Gestion-Variables-Entorno-Microservicios]]: Gestión modular de variables de entorno por microservicio, mínimo privilegio y preparación para Coolify.
- [[ADR-005-Gateway-Redis-Fail-Closed-y-Layerbase]]: Gateway con Redis como dependencia dura (503 RFC 9457 si cae), `/health` fuera de los guards, contador atómico y Layerbase 7.2.15 con SNI explícito.
- [[ADR-007-ms-plan-Dominio-Inmutable-Strategy-e-Inbox-Idempotente]]: `ms-plan` con dominio inmutable, Strategy como autoridad de derechos, inbox idempotente y tests contra el DDL real.
- [[ADR-008-ms-plan-Cambio-de-Plan-con-Outbox-Transaccional-y-Relay]]: Cambio de plan atómico con evento en el Outbox, relay con confirmaciones, versión por cuenta y hallazgo del pooler de Neon.
- [[ADR-009-ms-plan-Imagen-Docker-y-Servicios-en-Compose]]: Una imagen y tres procesos (web, consumer, relay) en el compose, usuario no-root, `Host: ms-plan` en `ALLOWED_HOSTS` y flujo E2E verificado.
- [[ADR-010-Imagenes-de-Gateway-y-Web-Client-y-Perfil-Apps-Completo]]: Imágenes del gateway y del web client, perfil `apps` completo con healthchecks, clave JWT pública de solo lectura y `NG_ALLOWED_HOSTS`; flujo verificado desde fuera con JWT.
- [[ADR-011-ms-identity-Argon2id-JWT-RS256-Blacklist-y-Outbox]]: `ms-identity` con Argon2id (perfil OWASP), JWT RS256 con los claims del gateway, refresh opaco rotativo con detección de reutilización, bloqueo 5/15 min (423), logout fail-closed en Redis y Outbox con relay confirmado.
- [[ADR-013-ms-profile-Identidad-por-Cabecera-y-Cuota-No-Lista]]: `ms-profile` confía en `X-Account-Id` del Gateway y responde `409` si la cuota aún no está proyectada.
- [[ADR-015-ms-template-Arquitectura-Hexagonal-y-Outbox]]: Arquitectura Hexagonal en `ms-template`, `CreateTemplate` como borrador (`active: false`), emisión condicional de `template.policy.changed`, transacciones Mongoose y coordinación de rutas públicas con el Gateway.
- [[ADR-016-ms-payments-Servicio-Aparte-Checkout-Alojado-y-Webhook]]: **Aceptado (2026-11-15)**: `ms-payment` (Gradle, Java 27) cobra con checkout mensual (`PRO` / `ENTERPRISE`), `mock-outcome` autenticado y webhook interno; `ms-plan` aplica el plan por `payment.succeeded` (`PAST_DUE` con 7 días de gracia); cancelación a fin de ciclo sin reembolso y devoluciones (`≤ 2 días` 100 % / `> 2 días` prorrateado) planificadas para Sprint 04.
- [[ADR-017-Revocacion-de-Sesiones-por-Cuenta-en-Redis]]: **Aceptado (2026-11-17)**: revocación inmediata de sesiones por cuenta en Redis (`jwt:account:blocked:<sub_id>`, TTL 900 s), comprobación `EXISTS` multiclave en 1 round-trip en el Gateway y defensa en profundidad para `/api/v1/admin/**`.
- [[ADR-018-Plan-ULTRA-Disenos-Propios-Catalogo-de-Fuentes-y-Bloqueo-de-Tarjetas]]: **Aceptado (2026-11-21)**: renombre `ENTERPRISE` → `ULTRA`, diseños propios con cuota (0/1/5), catálogo de fuentes en BD, clics unificados `LINK`/`SOCIAL` en `/go/:id` y bloqueo de tarjetas simuladas por huella HMAC.
- [[Catalogo-Templates-MongoDB-JsonSchema]]: Especificación de Design Tokens y validación BSON con `$jsonSchema`.
- [[Procedimiento-Reset-y-Reaplicacion-DDL]]: Runbook de reset destructivo y reaplicación de DDL en NeonDB y Atlas, con verificación posterior.
- [[Modulos-UI-Stitch-Angular]]: Arquitectura de los 8 módulos visuales para Google Stitch y Angular 21+.
- [[ADR-006-Atomic-Design-Moleculas-y-Organismos-Web-Client]]: Atomic Design en el web-client: 9 moléculas, organismos por feature, contenedores recompuestos y `styles.css` reducido a tokens y utilidades.
- [[ADR-012-web-client-Sesion-con-Signals-Interceptores-RFC-9457-y-Guard]]: Sesión del web client con Signals y `sessionStorage` (solo navegador), interceptores `jwtAuth`/`rfc9457Error` con renovación única, guards de ruta y onboarding encadenado contra el gateway.
- [[ADR-014-Integracion-E2E-Proxy-SSR-ms-profile-en-Compose-y-Postgres-Desechable]]: Integración E2E del Sprint 01: `ms-profile` en el Compose, proxy `/api/*` en el SSR del web client, Postgres desechable con los DDL oficiales y runner de 10 pasos (+ Playwright).
- [[Guia-E2E-Local-Compose-Sprint-01]]: Cómo levantar el stack completo, ejecutar el runner y el spec de navegador, leer la evidencia y desmontar.
- [[Guia-Desarrollo-Local-y-Paridad-Produccion]]: Entorno local unificado para los 4 integrantes (`local-stack.mjs`, `e2e-mongo` replica set, seeder idempotente `seed-local-dev.mjs`, matriz de paridad con Coolify/producción y comandos rápidos).
- [[Catalogo-Componentes-Web-Client]]: Inventario de átomos, moléculas, organismos y contenedores con sus entradas, salidas y consumidores.
- [[Identidad-Visual-Logo-Simbionte-Venom-90s]]: Identidad visual de marca, logotipo vectorial y favicon simbiótico inspirado en Venom de los 90 (paleta negro obsidiana, azul eléctrico y cian).

### 🗺️ 2.4. Mapas Espaciales Interactivos (`05-Canvas/`)
- [[Topologia-Sistemas-SymbioLink.canvas]]: Diagrama visual interactivo (JSON Canvas 1.0) conectando Gateway, los 6 microservicios, bases de datos y broker AMQP.
- [[Flujo-Aprovisionamiento-Plan-ms-plan-Fase-1.canvas]]: Flujo consumer → caso de uso → BD y Gateway → `GET /api/v1/plans/me` de `ms-plan` (Fase 1).
- [[Flujo-Autenticacion-ms-identity-Fase-1.canvas]]: Flujo cliente → gateway → casos de uso → BD/Redis y relay del outbox hacia las colas de `ms-plan` y `ms-profile`.
- [[Flujo-Alta-Perfil-ms-profile-Fase-1.canvas]]: Flujo consumer → CreateProfile → ClaimUsername de `ms-profile` (Fase 1).
- [[Flujo-Autenticacion-web-client-Tarea-2-2.canvas]]: Contenedores → fachada → `AuthStateService` → interceptores → gateway → `ms-identity`/`ms-plan`/`ms-profile`, con los guards de ruta.
- [[Flujo-E2E-Sprint-01.canvas]]: Los 10 pasos del E2E (runner y navegador) a través del proxy SSR, el gateway, los tres servicios, RabbitMQ, Redis y el Postgres desechable.
- [[Flujo-Suspension-y-Revocacion-ADR-017.canvas]]: Flujo de suspensión y reactivación de cuentas con revocación en Redis (ADR-017) y cascada AMQP hacia `ms-profile`.

### 📊 2.5. Vistas y Bases de Datos Locales (`06-Bases/`)
- [[Catalogo-Microservicios.base]]: Vista tabular de componentes y áreas de arquitectura.
- [[Proyectos-Fases.base]]: Vista tabular y tarjetas de seguimiento del ciclo de vida de fases.

### 🏃 2.6. Sprints y Product Backlog (`07-Sprints/`)
- [[Product-Backlog]]: Product Goal, Definition of Done, épicas (fases) y backlog ordenado por el Product Owner.
- [[Sprint-00-infraestructura-zero-trust-gateway]]: Sprint 00 - Cimiento de infraestructura Docker, DDLs y API Gateway.
- [[Sprint-01-identidad-planes-diseno-componentes]]: Sprint 01 - Identidad, Planes, Diseño UX/UI y creación de componentes Angular.
- [[Sprint-02-fachada-publica-perfil-y-analitica]]: Sprint 02 (completado, 26/26 pts) - Perfil, enlaces, fachada pública SSR, analítica y aduana multimedia.
- [[Sprint-03-cobro-suscripcion-y-capacidades-pro]]: Sprint 03 (completado, 21/21 pts: US-10, US-11, US-13) - Enlaces reales en el panel y la página pública, cobro de suscripción mensual y capacidades PRO.
- [[Sprint-04-ciclo-de-vida-de-suscripcion-y-administracion]]: Sprint 04 (completado, 18/18 pts; `T-04.11` diferida al Sprint 05) - Cancelación, vencimiento y reembolso de suscripción (`US-12`, `US-17`), moderación de cuentas y retiro de templates (`US-16`, con `T-04.11` diferida al Sprint 05), Quality Gate SonarQube 'A' (9/9) y Playwright E2E.
- [[Sprint-05-personalizacion-estadisticas-y-cierre]]: Sprint 05 (completado, `22/22 pts` + `T-04.11`) - Foto WebP, bio, redes sociales `SOCIALS_GROUP`, catálogo público y políticas dinámicas de templates (`template.policy.changed`), estadísticas por período UTC (`ms-analytics` 4 capas), límites admin por nivel (`T-04.11`) y cierre final `13/13`.
- [[Sprints.base]]: Historial tabular de sprints con objetivo, estado y puntos Done.

---

## 🔄 3. Skills del Ecosistema Monorepo
- **Ahorro de Tokens & Concisión:** `caveman`, `ultracave`
- **Eficiencia, Simplicidad & Anti-sobreingeniería:** `ponytail`, `ponytail-review`, `ponytail-audit`, `ponytail-debt`
- **Metodología de Ingeniería & Superpowers (TDD / YAGNI / "Lo justo y necesario"):** `using-superpowers`, `test-driven-development`, `writing-plans`, `executing-plans`, `systematic-debugging`, `verification-before-completion`, `brainstorming`
- **Diseño & UX/UI:** `frontend-design`, `impeccable`, `stitch-angular-architect`
- **Arquitectura & Calidad:** `clean-architecture`, `solid-principles`, `clean-code`, `sonarqube-clean-code`, `code-complexity-metrics`, `dead-code-duplication`, `refactoring-safely`
- **Segundo Cerebro & Obsidian:** `obsidian-markdown`, `obsidian-cli`, `json-canvas`, `obsidian-bases`
- **Gestión Ágil (Scrum):** `scrum-master`
- **Testing & E2E:** `playwright-best-practices`
