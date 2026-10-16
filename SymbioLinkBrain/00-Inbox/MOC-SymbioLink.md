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
updated: 2026-10-16
related:
  - "[[00-constitucion-arquitecto]]"
  - "[[07-obsidian-segundo-cerebro]]"
---

# 🧠 MOC Maestro: Plataforma SymbioLink (Segundo Cerebro)

Bienvenido al centro neurálgico del conocimiento y memoria técnica de **SymbioLink**. Este Map of Content (MOC) es el punto de partida oficial para cualquier agente de IA o ingeniero de software antes de planificar, refactorizar o codificar en el monorepo.

> [!NOTE]
> Este vault representa la **memoria persistente** de los agentes. Para prevenir alucinaciones o pérdida de contexto, toda decisión de diseño y contrato entre servicios debe validarse y registrarse aquí.

---

## 🏛️ 1. Constitución y Reglas de Gobernanza (`.agents/rules/`)

| Regla | Archivo de Regla | Ámbito de Aplicación | Enfoque Arquitectónico |
| :--- | :--- | :--- | :--- |
| **00** | [[00-constitucion-arquitecto]] | Global | SOLID, Clean Code, Cero Nulos, RFC 7807, Memoria PKM |
| **01** | [[01-frontend-angular-ssr-csr]] | `apps/web-client` | Angular 21+, Signals, Smart vs Dumb, SSR `/:username` |
| **02** | [[02-java-spring-ddd-hexagonal]] | `apps/ms-identity`, `ms-profile` | DDD Hexagonal, Composite Pattern, Anti-IDOR, `@Version` |
| **03** | [[03-python-django-clean]] | `apps/ms-plan`, `ms-media` | Clean Python, Magic Numbers, SHA-256, Pillow WebP, MinIO |
| **04** | [[04-node-nestjs-gateway-eda]] | `apps/api-gateway`, `ms-template`, `ms-analytics` | Redis Rate Limit/JTI, MongoDB Multi-Doc, CQRS Rollup |
| **05** | [[05-persistencia-seguridad-db]] | `**/*.sql`, `infra/**/*` | Database-per-Service, Schemas aislados, `gen_random_uuid()` |
| **06** | [[06-calidad-sonarqube-zero-warnings]] | Global | SonarQube Rating A, Cero warnings, Criptoseguridad |
| **07** | [[07-obsidian-segundo-cerebro]] | `SymbioLinkBrain/**/*` | Zettelkasten + P.A.R.A., Wikilinks, Canvas, Protocolo PKM |

---

## 🧩 2. Mapa de Topología y Microservicios

- [[ms-identity]] (`apps/ms-identity`): Java 21 Spring Boot - Gestión de cuentas y emisión de tokens.
- [[ms-profile]] (`apps/ms-profile`): Java 21 Spring Boot - Árbol de bloques de enlaces (Composite Pattern).
- [[ms-plan]] (`apps/ms-plan`): Python Django Clean - Cuotas de suscripción y límites de perfil.
- [[ms-media]] (`apps/ms-media`): Python Django Clean - Procesamiento WebP y almacenamiento MinIO S3.
- [[ms-template]] (`apps/ms-template`): NestJS + Mongoose - Catálogo de temas y validación `$jsonSchema`.
- [[ms-analytics]] (`apps/ms-analytics`): NestJS + PostgreSQL - Ingesta no bloqueante `202 Accepted` y rollup diario.
- [[api-gateway]] (`apps/api-gateway`): NestJS - Proxy inverso, CORS por lista blanca y blacklist JTI.
- [[web-client]] (`apps/web-client`): Angular 21+ - Fachada pública SSR y panel privado CSR.

---

## 📂 3. Navegación P.A.R.A.

- **[[01-Projects/]]**: Iniciativas en curso con entregables y fechas límite.
- **[[02-Areas/]]**: Áreas continuas (Seguridad Zero-Trust, Performance, UI/UX).
- **[[03-Resources/]]**: Especificaciones OpenAPI/AsyncAPI, guías de skills y referencias externas.
- **[[04-Archives/]]**: ADRs cerrados, notas de versiones previas y auditorías concluidas.
- **[[05-Canvas/]]**: Mapas visuales espaciales (.canvas) de arquitectura y topología de red.
- **[[06-Bases/]]**: Bases de datos locales estructuradas (.base) para inventario de componentes y endpoints.

---

## 🔄 4. Skills Activas del Ecosistema

- **Ahorro de Tokens & Concisión:** `caveman`
- **Eficiencia & Anti-bloat:** `ponytail`, `ponytail-review`
- **Diseño & UX/UI:** `ui-ux-pro-max`, `frontend-design`, `stitch-angular-architect`
- **Arquitectura & Calidad:** `clean-code-principles`, `clean-architecture`, `sonarqube-clean-code`
- **Segundo Cerebro & Obsidian:** `obsidian-markdown`, `obsidian-cli`, `json-canvas`, `obsidian-bases`, `defuddle`, `knap`
