# AGENTS.md - MANUAL DE NAVEGACIÓN Y ORQUESTACIÓN (SymbioLink)

Bienvenido, Agente de IA. Este documento es tu mapa de navegación primario y tu guía operativa dentro del monorepo políglota **SymbioLink**. Todo agente de terminal o asistente automatizado debe regirse por los principios y límites aquí descritos.

---

## 1. VISIÓN GENERAL Y TOPOLOGÍA DE SERVICIOS

SymbioLink es una plataforma empresarial descentralizada de enlaces personales y presencia digital, construida con arquitectura orientada a servicios (SOA/Microservicios), Domain-Driven Design (DDD), CQRS y modelo de seguridad Zero-Trust.

| Servicio | Path | Stack Tecnológico | Puerto Local | Persistencia / Almacenamiento | Responsabilidad Principal |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **web-client** | `apps/web-client` | Angular 21+ (SSR / CSR) | 4200 / 4000 | N/A (Consumo vía Gateway) | Interfaz pública `/:username` (SSR) y panel privado `/dashboard` (CSR). |
| **api-gateway** | `apps/api-gateway` | NestJS + TypeScript | 3000 | Redis (Rate Limiting y JTI Blacklist) | Proxy inverso, CORS por lista blanca, autenticación JWT stateless. |
| **ms-identity** | `apps/ms-identity` | Java 21 + Spring Boot 3 | 8081 | NeonDB (`symbio_identity_db`) | Gestión de cuentas, emisión de tokens, seguridad y tenants. |
| **ms-profile** | `apps/ms-profile` | Java 21 + Spring Boot 3 | 8082 | NeonDB (`symbio_profile_db`) | Árbol de bloques de enlaces (Composite), estados de perfil y anti-IDOR. |
| **ms-plan** | `apps/ms-plan` | Python 3.12 + Django Clean | 8000 | NeonDB (`symbio_plan_db`) | Planes de suscripción, cuotas de perfiles y reglas de facturación. |
| **ms-media** | `apps/ms-media` | Python 3.12 + Django Clean | 8001 | MinIO Local (S3 API) | Validación Magic Numbers, deduplicación SHA-256 y conversión WebP. |
| **ms-template** | `apps/ms-template` | NestJS + Mongoose | 3001 | MongoDB Atlas (`symbio_template_db`) | Catálogo de temas y transacciones multi-documento con `$jsonSchema`. |
| **ms-analytics** | `apps/ms-analytics` | NestJS + PostgreSQL | 3002 | NeonDB (`symbio_analytics_db`) | Ingesta no bloqueante `202 Accepted` y consultas CQRS con Rollup diario. |

---

## 2. ESTRUCTURA DE DIRECTORIOS DEL MONOREPO

```
symbiolink/
├── .agents/
│   ├── rules/                           # REGLAS CONTEXTUALES DE AGENTES (.mdc)
│   │   ├── 00-constitucion-arquitecto.mdc
│   │   ├── 01-frontend-angular-ssr-csr.mdc
│   │   ├── 02-java-spring-ddd-hexagonal.mdc
│   │   ├── 03-python-django-clean.mdc
│   │   ├── 04-node-nestjs-gateway-eda.mdc
│   │   ├── 05-persistencia-seguridad-db.mdc
│   │   ├── 06-calidad-sonarqube-zero-warnings.mdc
│   │   ├── 07-obsidian-segundo-cerebro.mdc
│   │   └── 08-framework-cli-scaffolding.mdc
│   └── skills/                          # SKILLS & REFACTORING GUIDES
│       ├── caveman/                     # Token compression in prose (source code intact)
│       ├── clean-architecture/          # Concentric circles, ports & adapters (DDD/CQRS)
│       ├── clean-code/                  # Robert C. Martin Clean Code fundamentals
│       ├── clean-code-principles/       # SOLID, DRY, KISS, strict CQS
│       ├── code-complexity-metrics/     # Cyclomatic and cognitive complexity metrics
│       ├── dead-code-duplication/       # Dead code and duplicate detection
│       ├── frontend-design/             # Distinctive, intentional visual design
│       ├── impeccable/                  # Frontend design, polish, critique & craft (out-of-distribution UI)
│       ├── ponytail/                    # Minimal complete solution, zero overengineering (SOLID, Clean Code, maintainable)
│       ├── ponytail-review/             # Pragmatic code review & anti-overengineering without degrading DDD
│       ├── refactoring-safely/          # Refactoring with characterization tests
│       ├── solid-principles/            # SOLID design principles
│       ├── sonarqube-clean-code/        # SonarQube Rating A and zero warnings rules
│       ├── stitch-angular-architect/    # Master UX/UI architect (3-pass workflow + Stitch)
│       ├── ui-ux-pro-max/               # UI/UX design intelligence and design tokens
│       ├── obsidian-markdown/           # Obsidian syntax, wikilinks, callouts, and frontmatter
│       ├── obsidian-cli/                # Headless Obsidian CLI operations (search, notes, vault)
│       ├── json-canvas/                 # Spatial mind maps and graphs in JSON Canvas 1.0
│       ├── obsidian-bases/              # Structured database views and `.base` files
│       ├── defuddle/                    # Web content extraction into clean semantic Markdown
│       └── knap/                        # Efficient template-based Markdown rendering
├── SymbioLinkBrain/                     # SEGUNDO CEREBRO (OBSIDIAN PKM & MEMORIA DEL AGENTE)
│   ├── 00-Inbox/                        # MOCs maestros (MOC-SymbioLink.md) y captura rápida
│   ├── 01-Projects/                     # Proyectos activos y entregables
│   ├── 02-Areas/                        # Áreas de responsabilidad continua
│   ├── 03-Resources/                    # Referencias técnicas y contratos
│   ├── 04-Archives/                     # Registros y ADRs archivados
│   ├── 05-Canvas/                       # Grafos y diagramas espaciales (.canvas)
│   └── 06-Bases/                        # Bases de datos y vistas tabulares (.base)
├── apps/                                # APLICACIONES Y MICROSERVICIOS
│   ├── api-gateway/                     # Gateway de entrada NestJS
│   ├── ms-analytics/                    # Servicio de analíticas CQRS
│   ├── ms-identity/                     # Servicio de identidad Java Spring Boot
│   ├── ms-media/                        # Servicio multimedia Python MinIO
│   ├── ms-plan/                         # Servicio de planes Python Django
│   ├── ms-profile/                      # Servicio de perfiles Java Spring Boot
│   ├── ms-template/                     # Servicio de temas NestJS MongoDB
│   └── web-client/                      # Frontend Angular 21+ SSR/CSR
├── packages/                            # PAQUETES Y CONTRATOS COMPARTIDOS
│   ├── contracts/                       # Especificaciones OpenAPI / AsyncAPI
│   └── shared-types/                    # DTOs y tipos TypeScript compartidos
├── infra/                               # INFRAESTRUCTURA COMO CÓDIGO (IaC)
│   ├── database/migrations/             # Migraciones SQL organizadas por servicio
│   ├── docker/                          # Docker Compose para entorno local
│   └── k8s/                             # Manifiestos de Kubernetes y Helm
├── AGENTS.md                            # Guía maestra de navegación para agentes
└── CLAUDE.md                            # Espejo de AGENTS.md para agentes Claude
```

---

## 3. MATRIZ DE REGLAS CONTEXTUALES (`.agents/rules/`)

Antes de realizar cambios en cualquier archivo, consulta la regla específica que gobierna ese contexto:

| Regla | Archivo de Regla | Ámbito de Aplicación | Directivas Clave |
| :--- | :--- | :--- | :--- |
| **00** | `00-constitucion-arquitecto.mdc` | Global (`alwaysApply: true`) | SOLID, functions <= 20 lines, max 3 params, CQS, zero nulls, cognitive complexity <= 8, zero empty catch blocks, secrets in env, RFC 7807, anti-overengineering (KISS/YAGNI). |
| **01** | `01-frontend-angular-ssr-csr.mdc` | `apps/web-client/**/*` | 100% Standalone, native Signals, Smart (Mediator/State machine) vs Dumb (OnPush/input/output), SSR on `/:username`, pure CSR on `/dashboard/**`. |
| **02** | `02-java-spring-ddd-hexagonal.mdc` | `apps/ms-identity/**/*`, `apps/ms-profile/**/*` | 4 hexagonal layers, 0 Spring/JPA imports in domain/, Factory Method, State, Composite, Strategy, `@Version`, `PESSIMISTIC_WRITE`, anti-IDOR `(id, accountId)`. |
| **03** | `03-python-django-clean.mdc` | `apps/ms-plan/**/*`, `apps/ms-media/**/*` | `mypy --strict`, `@dataclass(frozen=True)` without `models.Model`, Magic Numbers validation, SHA-256 deduplication, WebP with Pillow, MinIO S3 presigned URLs. |
| **04** | `04-node-nestjs-gateway-eda.mdc` | `apps/api-gateway/**/*`, `apps/ms-template/**/*`, `apps/ms-analytics/**/*` | Strict NestJS, Gateway without RabbitMQ, CORS whitelist, Redis rate limiting & JTI blacklist, MongoDB multi-doc transactions with `session.endSession()`, `$jsonSchema`, analytics `202 Accepted` and daily rollup. |
| **05** | `05-persistencia-seguridad-db.mdc` | `**/*.sql`, `infra/**/*` | Database-per-Service, `public` schema forbidden, `*_core`, `*_infra`, `extensions` schemas, app user restricted to DML, native `gen_random_uuid()`. |
| **06** | `06-calidad-sonarqube-zero-warnings.mdc` | Global (`alwaysApply: true`) | SonarQube Rating 'A'; zero warnings; repeated strings extraction (S1192); zero magic numbers; deterministic cleanup (S2095/S2115); Error instances on promise rejection (S6544); cryptosecure generators (`SecureRandom`, `crypto.randomUUID()`). |
| **07** | `07-obsidian-segundo-cerebro.mdc` | `**/*.md`, `vault/**/*`, `docs/**/*` | Second Brain (PKM Zettelkasten + PARA), atomic notes, normalized YAML frontmatter, bidirectional `[[wikilinks]]`, zero orphan notes, semantic callouts (`> [!NOTE]`), `.canvas` diagrams, and structured `.base` views. |
| **08** | `08-framework-cli-scaffolding.mdc` | `apps/**/*`, `packages/**/*` | Safe framework CLI scaffolding (`ng generate`, `nest generate`, `startapp`), path confinement, `--standalone --change-detection=OnPush`, clean layer restructuring, zero root pollution. |

---

## 4. CONVENCIONES DE CÓDIGO Y CONTROL DE VERSIONES

### 4.1. Convención de Mensajes de Commit (Conventional Commits)
Todo agente debe generar commits siguiendo estrictamente el formato:
`<tipo>(<alcance>): <descripción imperativa en presente>`

Tipos permitidos:
- `feat`: Nueva funcionalidad.
- `fix`: Corrección de un defecto o bug.
- `refactor`: Cambio de código que no altera el comportamiento externo.
- `test`: Incorporación o mejora de pruebas unitarias/integración.
- `docs`: Documentación o cambios en archivos markdown.
- `infra`: Modificaciones en Docker, K8s o pipelines de CI/CD.

Ejemplos:
- `feat(profile): implement composite pattern for content blocks`
- `fix(auth): enforce jti blacklist verification on session guard`
- `refactor(media): migrate image conversion to pillow webp pipeline`

### 4.2. Convención de Ramas (`branches`)
- `feat/<servicio>-<resumen-kebab-case>`
- `fix/<servicio>-<resumen-kebab-case>`
- `refactor/<servicio>-<resumen-kebab-case>`

---

## 5. COMANDOS DE EJECUCIÓN Y VALIDACIÓN RÁPIDA

### 5.1. Entorno de Infraestructura Local
```bash
# Levantar dependencias locales (Redis, MinIO, RabbitMQ, bases de datos)
docker compose -f infra/docker/docker-compose.yml up -d
```

### 5.2. Frontend (Angular 21+)
```bash
# Servidor de desarrollo CSR
npm --prefix apps/web-client run start

# Servidor SSR
npm --prefix apps/web-client run serve:ssr

# Pruebas unitarias
npm --prefix apps/web-client run test -- --watch=false
```

### 5.3. Microservicios Java Spring Boot (`ms-identity`, `ms-profile`)
```bash
# Compilar y ejecutar pruebas de arquitectura y unitarias
./apps/ms-identity/mvnw -f apps/ms-identity/pom.xml clean test
./apps/ms-profile/mvnw -f apps/ms-profile/pom.xml clean test

# Ejecución local
./apps/ms-identity/mvnw -f apps/ms-identity/pom.xml spring-boot:run
```

### 5.4. Microservicios Python Django (`ms-plan`, `ms-media`)
```bash
# Verificación de tipos estricta con mypy
mypy --strict apps/ms-plan/
mypy --strict apps/ms-media/

# Pruebas unitarias con pytest
pytest apps/ms-plan/
pytest apps/ms-media/
```

### 5.5. Microservicios Node NestJS (`api-gateway`, `ms-template`, `ms-analytics`)
```bash
# Compilación y verificación estricta de tipos
npm --prefix apps/api-gateway run build
npm --prefix apps/ms-template run build
npm --prefix apps/ms-analytics run build

# Pruebas unitarias
npm --prefix apps/api-gateway run test
```

---

## 6. QUALITY GATES PARA AGENTES DE IA

Antes de finalizar cualquier tarea o solicitar revisión, el agente debe verificar:
1. [ ] ¿Todas las funciones modificadas tienen <= 20 líneas y complejidad cognitiva <= 8?
2. [ ] ¿Se eliminaron todos los argumentos booleanos en favor de métodos descriptivos?
3. [ ] ¿Se evitó el uso de `null` / `None` mediante `Optional`, `Result` o `Special Case`?
4. [ ] ¿Se garantizó que `domain/` en los microservicios Java no importe Spring ni JPA?
5. [ ] ¿Las consultas de mutación o lectura en `ms-profile` incluyen la tupla `(id, accountId)` para mitigar IDOR?
6. [ ] ¿Se validó el tipo MIME con Magic Numbers en `ms-media` antes de procesar archivos?
7. [ ] ¿Las transacciones de MongoDB en `ms-template` liberan la sesión en un bloque `finally`?
8. [ ] ¿Todos los scripts SQL usan esquemas `*_core` / `*_infra` y `gen_random_uuid()` nativo?
9. [ ] ¿El código garantiza 0 warnings de linter y calificación SonarQube 'A' (sin Magic Numbers ni literales duplicados)?
10. [ ] ¿Se utiliza cierre determinista de recursos (`try-with-resources`/`with`/`finally`) y generadores criptoseguros para tokens?
11. [ ] ¿Se consultó `SymbioLinkBrain/00-Inbox/MOC-SymbioLink.md` para recuperar la memoria del proyecto y se persistió cualquier nuevo ADR o decisión arquitectónica en el Segundo Cerebro?
12. [ ] ¿El diseño es mantenible, sencillo de entender y libre de sobreingeniería (KISS, YAGNI, sin abstracciones prematuras ni patrones inflados, aplicando SOLID y Clean Code con pragmatismo)?
13. [ ] ¿Los archivos generados vía CLI (`ng`, `nest`, `startapp`) respetaron los flags obligatorios (`OnPush`, `standalone`), la estructura de capas (Clean/Hexagonal) y no contaminaron la raíz?

---

## 7. GESTIÓN DE MEMORIA Y PERSISTENCIA COGNITIVA (SEGUNDO CEREBRO OBSIDIAN)

Para evitar la pérdida de contexto entre sesiones o dependencias de memoria efímera de chat, la **memoria técnica y arquitectónica oficial** del agente reside en el vault Obsidian `SymbioLinkBrain/`:

### 7.1. Protocolo de Lectura de Memoria (Input)
- **OBLIGATORIO:** Al iniciar una sesión o recibir una tarea que involucre modelos de dominio, flujos entre microservicios, seguridad o contratos, el agente debe leer `SymbioLinkBrain/00-Inbox/MOC-SymbioLink.md`.
- El agente navegará a través de los `[[wikilinks]]` hacia las notas pertinentes en `01-Projects/`, `02-Areas/` o `03-Resources/`.
- PROHIBIDO alucinar contratos o inventar puertos sin comprobar las especificaciones registradas en el vault.

### 7.2. Protocolo de Persistencia de Memoria (Output)
- **OBLIGATORIO:** Cada vez que el agente complete una decisión arquitectónica (ADR), diseñe una nueva entidad o cree un flujo de eventos, debe persistir una nota atómica en `SymbioLinkBrain/` con frontmatter formal y `[[wikilinks]]` según la regla `07-obsidian-segundo-cerebro.mdc`.
- Los diagramas de topología y secuencia deben guardarse en formato JSON Canvas 1.0 (`.canvas`) en `SymbioLinkBrain/05-Canvas/`.

