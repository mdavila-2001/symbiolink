# CLAUDE.md - NAVIGATION AND ORCHESTRATION MANUAL (SymbioLink)

> **Note:** This document is an exact mirror of [AGENTS.md](file:///c:/NUR/Web%20III/symbiolink/AGENTS.md) optimized for Claude assistants and compatible CLI agents.

Welcome, AI Agent. This document is your primary navigation map and operational guide within the **SymbioLink** polyglot monorepo. Every terminal agent, coding assistant, or automated worker must abide by the principles and boundaries described herein.

---

## 1. ARCHITECTURAL OVERVIEW & SERVICE TOPOLOGY

SymbioLink is a decentralized enterprise personal link and digital presence platform built with Service-Oriented / Microservices Architecture (SOA), Domain-Driven Design (DDD), CQRS, and a Zero-Trust security model.

| Service | Path | Tech Stack | Local Port | Persistence / Storage | Primary Responsibility |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **web-client** | `apps/symbiolink-web-client` | Angular 22+ (SSR / CSR) | 4200 / 4000 | N/A (Consumed via Gateway) | Public facade `/:username` (SSR) and private dashboard `/dashboard` (CSR). |
| **api-gateway** | `apps/symbiolink-api-gateway` | NestJS + TypeScript | 3000 | Redis (Rate Limiting & JTI Blacklist) | Reverse proxy, whitelisted CORS, stateless JWT authentication. |
| **ms-identity** | `apps/symbiolink-ms-identity` | Java 27 + Spring Boot 4.x | 8081 | NeonDB (`symbiolink_identity_db`) | Account management, token issuance, security, and multi-tenancy. |
| **ms-profile** | `apps/symbiolink-ms-profile` | Java 27 + Spring Boot 4.x | 8082 | NeonDB (`symbiolink_profile_db`) | Link block composite tree, profile states, and anti-IDOR enforcement. |
| **ms-payment** | `apps/symbiolink-ms-payment` | Java 27 + Spring Boot 4.x (Gradle) | 8083 | NeonDB (`symbiolink_payments_db`, schema `payments_core`) + RabbitMQ (outbox relay) | Checkout sessions via mock gateway, idempotent signed webhooks, payment state machine, and transactional outbox event publishing. |
| **ms-plan** | `apps/symbiolink-ms-plan` | Python 3.12 + Django Clean | 8000 | NeonDB (`symbiolink_plan_db`) | Subscription tiers, profile quotas, and billing domain rules. |
| **ms-media** | `apps/symbiolink-ms-media` | Python 3.12 + Django Clean | 8001 | Local MinIO (S3 API) | Magic number validation, SHA-256 deduplication, WebP conversion. |
| **ms-template** | `apps/symbiolink-ms-template` | NestJS + Mongoose | 3001 | MongoDB Atlas (`symbiolink_template_db`) | Theme catalog and multi-document transactions with `$jsonSchema`. |
| **ms-analytics** | `apps/symbiolink-ms-analytics` | NestJS + PostgreSQL | 3002 | NeonDB (`symbiolink_analytics_db`) | Non-blocking `202 Accepted` ingestion and CQRS queries with daily rollup. |

---

## 2. MONOREPO DIRECTORY STRUCTURE

```
symbiolink/
├── .agents/
│   ├── rules/                           # CONTEXTUAL AGENT RULES (.mdc)
│   │   ├── 00-constitucion-arquitecto.mdc
│   │   ├── 01-frontend-angular-ssr-csr.mdc
│   │   ├── 02-java-spring-ddd-hexagonal.mdc
│   │   ├── 03-python-django-clean.mdc
│   │   ├── 04-node-nestjs-gateway-eda.mdc
│   │   ├── 05-persistencia-seguridad-db.mdc
│   │   ├── 06-calidad-sonarqube-zero-warnings.mdc
│   │   ├── 07-obsidian-segundo-cerebro.mdc
│   │   ├── 08-framework-cli-scaffolding.mdc
│   │   └── 09-convenciones-codigo.mdc
│   └── skills/                          # SKILLS & REFACTORING GUIDES
│       ├── brainstorming/                  # Idea framing before code: companions, prompts, decision framing
│       ├── caveman/                        # Token compression in prose (source code intact)
│       ├── clean-architecture/             # Concentric circles, ports & adapters (DDD/CQRS)
│       ├── clean-code/                     # Robert C. Martin Clean Code fundamentals
│       ├── code-complexity-metrics/        # Cyclomatic and cognitive complexity metrics
│       ├── dead-code-duplication/          # Dead code and duplicate detection
│       ├── design-taste-frontend/          # Anti-slop professional company sites: hero/section discipline, checker and finish gate in a real browser
│       ├── diagnosing-superpowers/         # Post-hoc session diagnostics: stumbles, repeated work, drift
│       ├── dispatching-parallel-agents/    # Parallel subagent orchestration
│       ├── executing-plans/                # Plan execution with task-level tracking
│       ├── finishing-a-development-branch/ # Branch wrap-up: verification, merge or PR handoff
│       ├── frontend-design/                # Distinctive, intentional visual design
│       ├── gemini-frontend-design/         # Anti-AI-slop architectural craft, typography discipline & visual critique
│       ├── git-flow/                       # Standard Git Flow: dev base, feat/fix naming, own remote, PRs
│       ├── impeccable/                     # Frontend design, polish, critique & craft (out-of-distribution UI)
│       ├── investigate-first/              # Evidence-ranked hypotheses before editing a failing system
│       ├── json-canvas/                    # Spatial mind maps and graphs in JSON Canvas 1.0
│       ├── karpathy-guidelines/            # Behavioral guidelines to reduce LLM coding mistakes (simplicity, surgical changes)
│       ├── migration/                      # Reversible, compatibility-safe schema, data and API migrations
│       ├── obsidian-bases/                 # Structured database views and `.base` files
│       ├── obsidian-cli/                   # Headless Obsidian CLI operations (search, notes, vault)
│       ├── obsidian-markdown/              # Obsidian syntax, wikilinks, callouts, and frontmatter
│       ├── playwright-best-practices/      # E2E/UI/API testing with Playwright (flaky tests, auth, mocking, CI)
│       ├── ponytail/                       # Minimal complete solution, zero overengineering (SOLID, Clean Code, maintainable)
│       ├── ponytail-audit/                 # Whole-repo audit: bugs, risk, bloat, what to delete
│       ├── ponytail-debt/                  # Debt ledger of every `shortcut:` comment
│       ├── ponytail-review/                # Pragmatic code review & anti-overengineering without degrading DDD
│       ├── receiving-code-review/          # Responding to review feedback with evidence, no defensiveness
│       ├── refactoring-safely/             # Refactoring with characterization tests
│       ├── requesting-code-review/         # Asking for a review that can actually be answered
│       ├── scrum-master/                   # Scrum facilitation (backlog, sprints, review, retro) stored in the Obsidian vault
│       ├── solid-principles/               # SOLID design principles
│       ├── sonarqube-clean-code/           # SonarQube Rating A and zero warnings rules
│       ├── stitch-angular-architect/       # Master UX/UI architect (3-pass workflow + Stitch)
│       ├── subagent-driven-development/    # Implementer/reviewer subagent loop
│       ├── systematic-debugging/           # Root cause first: trace, isolate, condition-based waiting
│       ├── test-driven-development/        # Red-green-refactor: minimal code to pass
│       ├── ui-ux-pro-max/                  # Comprehensive UI/UX design intelligence, palettes, typography & layout rules
│       ├── ultracave/                      # Extreme token compression on top of caveman mode
│       ├── using-git-worktrees/            # Isolated worktrees for parallel work
│       ├── using-superpowers/              # Index and routing of the disciplined-engineering skill set
│       ├── verification-before-completion/ # Evidence before claiming work is done
│       ├── writing-plans/                  # Plan authoring format
│       └── writing-skills/                 # Authoring and testing new skills
├── SymbioLinkBrain/                     # SECOND BRAIN (OBSIDIAN PKM & AGENT MEMORY)
│   ├── 00-Inbox/                        # Master MOCs (MOC-SymbioLink.md) and rapid capture
│   ├── 01-Projects/                     # Active projects and phase deliverables
│   ├── 02-Areas/                        # Continuous responsibility areas and architectural governance
│   ├── 03-Resources/                    # Technical references, schemas, and API contracts
│   ├── 04-Archives/                     # Archived records and completed ADRs
│   ├── 05-Canvas/                       # Spatial system graphs and flow diagrams (.canvas)
│   ├── 06-Bases/                        # Structured database views and tabular registries (.base)
│   └── 07-Sprints/                      # Scrum records: Product Backlog and one note per sprint
├── apps/                                # APPLICATIONS AND MICROSERVICES
│   ├── symbiolink-api-gateway/          # NestJS Inbound API Gateway
│   ├── symbiolink-ms-analytics/         # NestJS CQRS Analytics Service
│   ├── symbiolink-ms-identity/          # Java Spring Boot Identity Service
│   ├── symbiolink-ms-media/             # Python Django MinIO Media Service
│   ├── symbiolink-ms-payment/           # Java Spring Boot Payment Service
│   ├── symbiolink-ms-plan/              # Python Django Subscription & Quota Service
│   ├── symbiolink-ms-profile/           # Java Spring Boot Profile Service
│   ├── symbiolink-ms-template/          # NestJS MongoDB Theme Service
│   └── symbiolink-web-client/           # Angular 22+ SSR/CSR Frontend Client
├── packages/                            # SHARED CONTRACTS AND PACKAGES
│   ├── contracts/                       # OpenAPI / AsyncAPI formal specifications
│   └── shared-types/                    # Shared TypeScript DTOs and type definitions
├── infra/                               # INFRASTRUCTURE AS CODE (IaC)
│   ├── database/migrations/             # SQL migrations partitioned by microservice
│   └── docker/                          # Docker Compose local development environment
├── .editorconfig                        # Cross-language formatting (UTF-8, LF, indentation per language)
├── AGENTS.md                            # Master navigation guide for AI agents
└── CLAUDE.md                            # Claude-specific mirror of AGENTS.md
```

---

## 3. CONTEXTUAL RULES MATRIX (`.agents/rules/`)

Before making changes to any file, consult the specific rule governing that context:

| Rule | Rule File | Scope | Key Directives |
| :--- | :--- | :--- | :--- |
| **00** | `00-constitucion-arquitecto.mdc` | Global (`alwaysApply: true`) | SOLID, functions <= 20 lines, max 3 params, CQS, zero nulls, cognitive complexity <= 8, zero empty catch blocks, secrets in env, RFC 9457 (obsoletes RFC 7807), anti-overengineering (KISS/YAGNI). |
| **01** | `01-frontend-angular-ssr-csr.mdc` | `apps/symbiolink-web-client/**/*` | 100% Standalone, native Signals, Smart (Mediator/State machine) vs Dumb (OnPush/input/output), SSR on `/:username`, pure CSR on `/dashboard/**`. |
| **02** | `02-java-spring-ddd-hexagonal.mdc` | `apps/symbiolink-ms-identity/**/*`, `apps/symbiolink-ms-profile/**/*`, `apps/symbiolink-ms-payment/**/*` | 4 hexagonal layers, 0 Spring/JPA imports in domain/, Factory Method, State, Composite, Strategy, `@Version`, `PESSIMISTIC_WRITE`, anti-IDOR `(id, accountId)`. |
| **03** | `03-python-django-clean.mdc` | `apps/symbiolink-ms-plan/**/*`, `apps/symbiolink-ms-media/**/*` | `mypy --strict`, `@dataclass(frozen=True)` without `models.Model`, Magic Numbers validation, SHA-256 deduplication, WebP with Pillow, MinIO S3 presigned URLs. |
| **04** | `04-node-nestjs-gateway-eda.mdc` | `apps/symbiolink-api-gateway/**/*`, `apps/symbiolink-ms-template/**/*`, `apps/symbiolink-ms-analytics/**/*` | Strict NestJS, Gateway without RabbitMQ, CORS whitelist, Redis rate limiting & JTI blacklist, MongoDB multi-doc transactions with `session.endSession()`, `$jsonSchema`, analytics `202 Accepted` and daily rollup. |
| **05** | `05-persistencia-seguridad-db.mdc` | `**/*.sql`, `infra/**/*` | Database-per-Service, `public` schema forbidden, `*_core`, `*_infra`, `extensions` schemas, app user restricted to DML, native `gen_random_uuid()`. |
| **06** | `06-calidad-sonarqube-zero-warnings.mdc` | Global (`alwaysApply: true`) | SonarQube Rating 'A' and coverage >= 80% (versioned gate `infra/scripts/sonar-quality-gate.mjs`); zero warnings; repeated strings extraction (S1192); zero magic numbers; deterministic cleanup (S2095/S2115); Error instances on promise rejection (S6544); cryptosecure generators (`SecureRandom`, `crypto.randomUUID()`). |
| **07** | `07-obsidian-segundo-cerebro.mdc` | `**/*.md`, `vault/**/*`, `docs/**/*` | Second Brain (PKM Zettelkasten + PARA), atomic notes, normalized YAML frontmatter, bidirectional `[[wikilinks]]`, zero orphan notes, semantic callouts (`> [!NOTE]`), `.canvas` diagrams, and structured `.base` views. |
| **08** | `08-framework-cli-scaffolding.mdc` | `apps/**/*`, `packages/**/*` | Safe framework CLI scaffolding (`ng generate`, `nest generate`, `startapp`), path confinement, `--standalone --change-detection=OnPush`, clean layer restructuring, zero root pollution. |
| **09** | `09-convenciones-codigo.mdc` | `apps/**/*`, `packages/**/*`, `infra/**/*` | File naming matrix (Java `PascalCase`, Python/SQL `snake_case`, TypeScript `kebab-case` + role suffix), casing per ecosystem, test naming (`*.e2e.spec.ts`), no `I` interface prefix, `.editorconfig` formatting. |

---

## 4. CODE CONVENTIONS AND VERSION CONTROL

### 4.1. Commit Message Conventions (Conventional Commits)
All agents must generate commits strictly adhering to the format:
`<type>(<scope>): <imperative present-tense description>`

Allowed types:
- `feat`: New functionality or capability.
- `fix`: Defect or bug fix.
- `refactor`: Code change that neither fixes a bug nor adds a feature.
- `test`: Adding or correcting unit/integration tests.
- `docs`: Documentation updates or Markdown changes.
- `infra`: Changes to Docker or CI/CD pipelines.

Examples:
- `feat(profile): implement composite pattern for content blocks`
- `fix(auth): enforce jti blacklist verification on session guard`
- `refactor(media): migrate image conversion to pillow webp pipeline`

### 4.2. Branch Conventions & Git Flow
- **Base Branch:** All feature and bugfix branches MUST be created from `dev` (`git checkout dev && git pull origin dev`). Direct commits or pushes to `dev` or `main` are **STRICTLY FORBIDDEN**.
- **Branch Naming Nomenclature:**
  - `feat/<nombre-de-la-feature>` (for new features or capabilities, e.g., `feat/profile-blocks-tree`, `feat/ms-identity-jwt-auth`)
  - `fix/<nombre-de-la-feature>` (for bug fixes or security patches, e.g., `fix/token-jti-blacklist`)
  - Always lowercase `kebab-case`.
- **Dedicated Remote Branch ("Remoto Propio"):**
  - Every branch must have its own remote tracking branch published on origin (`git push -u origin <branch-name>`).
- **Integration Flow:** Integration into `dev` is performed exclusively via Pull Request after local verification with Docker (there is no GitHub CI: Actions is disabled for billing reasons, so every check runs locally). Reference skill: `git-flow`.

### 4.3. File Naming Matrix
Full detail in `.agents/rules/09-convenciones-codigo.mdc`.

| Ecosystem | Extension | File Case | Examples |
| :--- | :--- | :--- | :--- |
| Java 27 | `.java` | `PascalCase` (= public type name) | `UserProfile.java`, `RegisterAccountUseCase.java`, `JpaProfileRepositoryAdapter.java` |
| Python 3.12 | `.py` | `snake_case` | `media_processor.py`, `plan_quota_service.py` |
| SQL | `.sql` | `snake_case` | `v1_create_identity_schema.sql` |
| TypeScript (Angular 22 & NestJS) | `.ts` | `kebab-case` + role suffix | `auth-session.guard.ts`, `profile-card.component.ts`, `update-theme.dto.ts` |

Tests: `*.spec.ts` (unit), `*.e2e.spec.ts` (Playwright), `test_*.py` (pytest), `*Test.java` (JUnit). Tool-mandated names (`__init__.py`, `manage.py`, `index.ts`, `environment.ts`, `package-info.java`, `.gitkeep`) are exempt.

### 4.4. Polyglot Style Matrix

| Concern | Java 27 | Python 3.12 | TypeScript | SQL |
| :--- | :--- | :--- | :--- | :--- |
| Types / classes | `PascalCase` | `PascalCase` | `PascalCase` | n/a |
| Methods / functions | `camelCase` | `snake_case` | `camelCase` | `snake_case` |
| Variables / fields | `camelCase` | `snake_case` | `camelCase` | `snake_case` |
| Constants | `SCREAMING_SNAKE_CASE` | `SCREAMING_SNAKE_CASE` | `SCREAMING_SNAKE_CASE` | n/a |

- **Java:** no `I` prefix on interfaces (use role names: `ProfileRepository`); `record` for Value Objects; zero Spring/JPA annotations in `domain/`.
- **Python:** `mypy --strict` at 100%; Value Objects with `@dataclass(frozen=True)`.
- **TypeScript:** Dumb components use `ChangeDetectionStrategy.OnPush` and native Signals.
- **SQL:** `snake_case` tables and columns; `public` schema forbidden (`*_core` / `*_infra` only); `UUID` primary keys with `gen_random_uuid()`.
- **Transversal:** RFC 9457 `ProblemDetails` errors (obsoletes RFC 7807); anti-IDOR `(id, accountId)` on every read and mutation; Clean Code limits from Rule 00.

### 4.5. Formatting (`.editorconfig`)
UTF-8, LF line endings, trimmed trailing whitespace. Indentation: 2 spaces for TypeScript/JSON, 4 spaces for Java/Python/SQL.

---

## 5. RUNTIME COMMANDS & RAPID VALIDATION

### 5.1. Self-Contained Local Infrastructure & Team Seeder (9 Services)
Use the self-contained Docker Compose stack (PostgreSQL + MongoDB `rs0` + MinIO + Redis + RabbitMQ + all 9 apps) for consistent local testing with production parity (full runbook and test accounts in `SymbioLinkBrain/03-Resources/Guia-Desarrollo-Local-y-Paridad-Produccion.md`):
```bash
# Recommended turnkey workflow for all 4 teammates (auto-generates JWT keys if missing)
node infra/scripts/local-stack.mjs up       # Boot all 9 services + DB/theme seeds
node infra/scripts/local-stack.mjs seed     # Seed idempotent admin (ROLE_ADMIN), BASICO & PRO accounts
node infra/scripts/local-stack.mjs verify   # Run guardrails + Sprint 01..05 API E2E runners
node infra/scripts/local-stack.mjs down     # Destroy containers and disposable volumes

# Cloud-connected Compose (requires root .env and apps/*/.env)
docker compose --env-file .env -f infra/docker/docker-compose.yml up -d
```

### 5.2. Test Pyramid & Fast Parallel Verification (`verify-fast.mjs`)
All services separate **Unit** (fast, no Docker), **Integration** (Testcontainers / controller specs), and **E2E** (`local-stack.mjs verify` + Playwright Chrome):
```bash
# Fast parallel pre-commit check across all 9 services (Unit + Lint + tsgo + mypy, no Docker)
node infra/scripts/verify-fast.mjs

# Optional: speed up repeated Java Testcontainers integration runs on local workstation
# export TESTCONTAINERS_REUSE_ENABLE=true
```

### 5.3. Frontend (Angular 22+, `happy-dom` + `tsgo`)
```bash
yarn --cwd apps/symbiolink-web-client start              # CSR dev server
yarn --cwd apps/symbiolink-web-client serve:ssr:symbiolink-web-client
yarn --cwd apps/symbiolink-web-client typecheck          # Native Go tsgo app typecheck (~1s)
yarn --cwd apps/symbiolink-web-client typecheck:e2e      # Native Go tsgo e2e typecheck (~1s)
yarn --cwd apps/symbiolink-web-client test --watch=false # Unit tests (Vitest + happy-dom)
yarn --cwd apps/symbiolink-web-client e2e                # Playwright Chrome E2E against Compose
```

### 5.4. Java Spring Boot Microservices (`ms-identity`, `ms-profile`, `ms-payment`)
```bash
# Unit + ArchUnit tests only (fast, no Docker)
./apps/symbiolink-ms-identity/mvnw -f apps/symbiolink-ms-identity/pom.xml test -DexcludedTestGroups=integration
./apps/symbiolink-ms-profile/mvnw -f apps/symbiolink-ms-profile/pom.xml test -Punit
./apps/symbiolink-ms-payment/gradlew -p apps/symbiolink-ms-payment unitTest

# Full Unit + Integration suites (Testcontainers Postgres + RabbitMQ + Redis)
./apps/symbiolink-ms-identity/mvnw -f apps/symbiolink-ms-identity/pom.xml clean test
./apps/symbiolink-ms-profile/mvnw -f apps/symbiolink-ms-profile/pom.xml clean test
./apps/symbiolink-ms-payment/gradlew -p apps/symbiolink-ms-payment clean test
```

### 5.5. Python Django Microservices (`ms-plan`, `ms-media`)
```bash
# Strict type checking (mypy daemon/cache outside NTFS /mnt/d on WSL2)
mypy --strict --cache-dir /tmp/symbiolink-mypy-plan .
mypy --strict --cache-dir /tmp/symbiolink-mypy-media .

# Unit tests in parallel (no Docker) vs Integration tests (Testcontainers)
pytest -m "not integration" -n auto
pytest -m integration
```

### 5.6. Node NestJS Microservices (`api-gateway`, `ms-template`, `ms-analytics`)
```bash
# Per service (oxlint Rust+tsgolint, native Go tsgo, Vitest unit/e2e, Nest build)
yarn --cwd apps/symbiolink-api-gateway lint && yarn --cwd apps/symbiolink-api-gateway typecheck
yarn --cwd apps/symbiolink-api-gateway test && yarn --cwd apps/symbiolink-api-gateway test:e2e
yarn --cwd apps/symbiolink-ms-template build && yarn --cwd apps/symbiolink-ms-template test
yarn --cwd apps/symbiolink-ms-analytics build && yarn --cwd apps/symbiolink-ms-analytics test
```

### 5.7. Infra guardrails (local)
```bash
# Plantillas .env.example, endpoints versionados y migraciones declaradas.
# No necesita red, credenciales ni base de datos: corre en segundos.
node infra/scripts/check-infra-guardrails.mjs

# Contra otro checkout (por ejemplo una rama distinta en un worktree):
node infra/scripts/check-infra-guardrails.mjs --root ../symbiolink-otra-rama
```
No hay CI de GitHub (Actions se retiró por facturación): ejecútalo en local antes de abrir cada PR, junto con las suites y los runners E2E con Docker de las guías `Guia-Desarrollo-Local-y-Paridad-Produccion` y `Guia-E2E-Local-Compose-Sprint-01`.

---

## 6. QUALITY GATES FOR AI AGENTS

Before finalizing any task or requesting review, the agent MUST verify:
1. [ ] Do all modified functions have <= 20 lines and cognitive complexity <= 8?
2. [ ] Were all boolean flag arguments eliminated in favor of descriptive methods?
3. [ ] Was `null` / `None` avoided through `Optional`, `Result`, or `Special Case` objects?
4. [ ] Does `domain/` in Java microservices have zero imports of Spring and JPA?
5. [ ] Do all mutation and read queries in `ms-profile` enforce the `(id, accountId)` tuple to mitigate IDOR?
6. [ ] Was the MIME type verified with Magic Numbers in `ms-media` before processing files?
7. [ ] Do MongoDB transactions in `ms-template` reliably release the session in a `finally` block?
8. [ ] Do all SQL scripts use `*_core` / `*_infra` schemas and native `gen_random_uuid()`?
9. [ ] Does the code guarantee 0 linter warnings, SonarQube 'A' rating and >= 80% coverage in the touched services (zero Magic Numbers and no duplicated string literals)?
10. [ ] Is deterministic resource cleanup applied (`try-with-resources` / `with` / `finally`) and are security tokens generated cryptographically (`SecureRandom`, `crypto.randomUUID()`)?
11. [ ] Was `SymbioLinkBrain/00-Inbox/MOC-SymbioLink.md` consulted to retrieve project memory, and was any new ADR or architectural decision persisted in the Second Brain?
12. [ ] Is the design maintainable, easy to understand, and free of overengineering (KISS, YAGNI, no premature abstractions or bloated patterns, pragmatically applying SOLID and Clean Code)?
13. [ ] Did framework CLI scaffolding (`ng`, `nest`, `startapp`) comply with mandatory flags (`OnPush`, `standalone`), adhere to clean layer restructuring, and avoid root pollution?
14. [ ] Do new or renamed files follow the naming matrix and casing of Rule 09 (`PascalCase` Java, `snake_case` Python/SQL, `kebab-case` + role suffix TypeScript, no `I` interface prefix)?

---

## 7. MEMORY MANAGEMENT & COGNITIVE PERSISTENCE (OBSIDIAN SECOND BRAIN)

> [!CRITICAL]
> **THE OBSIDIAN SECOND BRAIN (`SymbioLinkBrain/`) IS THE SINGLE SOURCE OF TRUTH AND MEMORY:**
> AI agents, subagents, terminal assistants, and automated workers do NOT maintain long-term memory across chat sessions or context truncations. Ephemeral prompt summaries and chat history are lossy. The **sole authoritative memory** of SymbioLink—containing all business invariants, architecture decisions (ADR-001 through ADR-015), Sprint states, OpenAPI contracts, and AMQP event matrices—resides exclusively in the `SymbioLinkBrain/` vault.

### 7.1. Memory Ingestion Protocol (Input)
- **MANDATORY:** Before executing ANY task, creating plans, implementing features, or answering questions on domain logic, the agent MUST read `SymbioLinkBrain/00-Inbox/MOC-SymbioLink.md`.
- Navigate via `[[wikilinks]]` to the relevant notes in `01-Projects/`, `02-Areas/`, `03-Resources/`, or `07-Sprints/`.
- STRICTLY FORBIDDEN: Hallucinating contracts, inventing DTOs/ports, or assuming requirements without verifying specifications explicitly recorded in the vault.

### 7.2. Cognitive Persistence Protocol (Output)
- **MANDATORY:** Whenever the agent completes an architectural decision (ADR), designs an entity, alters a contract, or closes a sprint task, it must persist an atomic note in `SymbioLinkBrain/` with formal YAML frontmatter and `[[wikilinks]]` according to rule `07-obsidian-segundo-cerebro.mdc`.
- Topology and sequence diagrams must be persisted in JSON Canvas 1.0 format (`.canvas`) in `SymbioLinkBrain/05-Canvas/`.
- Ensure zero orphan notes: every new note must connect back to `MOC-SymbioLink.md` or its parent area.

---

## 8. SKILL LOADING PROTOCOL (`.agents/skills/`)

Project skills live in `.agents/skills/`, not `.claude/skills/`, so Claude Code and terminal agents do not discover them automatically. Every Claude assistant, coding agent, or automated worker **MUST** follow this protocol to access and execute skills:

- **Trigger:** When a task matches a row, `Read` `.agents/skills/<skill>/SKILL.md` **before** acting and follow its instructions strictly. Open its `references/`, `rules/`, or `scripts/` only when the `SKILL.md` points to them.
- **Slash commands & Prompts:** An invocation like `/<skill>` or prompts requesting specific capabilities (e.g., "actúa como Project Manager", "refinemos el backlog", "diseña un plan", "revisa el código") mean "load it" — read its `SKILL.md`; do not call the built-in `Skill` tool for project skills.
- **Economy:** Never preload all skills. Load at most the 1–2 most specific skills per task.
- **Precedence:** `.agents/rules/*.mdc` and this manual override any skill when they conflict.
- **Maintenance:** Adding or removing a folder in `.agents/skills/` requires updating this table in the same change.

### 8.1. Available Skills Catalog

| Category | Skill | Load When (Triggers & Responsibilities) |
| :--- | :--- | :--- |
| **Project Management & Planning** | `scrum-master` | **Project Manager / Scrum Master:** Facilitating Scrum in `SymbioLinkBrain/07-Sprints/` ? backlog refinement, user stories (Given/When/Then, INVEST), sprint planning with Sprint Goal, daily check-ins, sprint review, retro, and velocity tracking. |
| | `writing-plans` | Creating structured, multi-step technical implementation plans with specs and testing steps before touching code. |
| | `executing-plans` | Inline execution of implementation plans with task-by-task tracking, verification, and checkpoints. |
| | `brainstorming` | Creative framing, requirements elicitation, design exploration, or deciding between architectural alternatives before building. |
| **Architecture & Code Quality** | `clean-architecture` | Structuring code by layers (concentric circles), Dependency Rule, ports & adapters (Hexagonal), isolating business rules from frameworks/DB. |
| | `clean-code` | Applying Robert C. Martin Clean Code fundamentals (naming, single responsibility functions <= 20 lines, zero nulls, error handling). |
| | `solid-principles` | Designing or refactoring classes and modules according to SRP, OCP, LSP, ISP, and DIP. |
| | `sonarqube-clean-code` | Meeting SonarQube Rating 'A', zero warnings/smells/bugs, resource cleanup, crypto-security (Rule 06). |
| | `code-complexity-metrics` | Measuring and lowering cyclomatic/cognitive complexity (<= 8), nesting depth, function length, and coupling. |
| | `dead-code-duplication` | Detecting and removing dead code, unused exports/dependencies, circular imports, and duplicated logic. |
| | `refactoring-safely` | Legacy or large-scale refactoring with characterization tests and Strangler Fig pattern without breaking behavior. |
| | `migration` | Reversible, compatibility-safe migrations (database schema, data, API contracts, protocols, configuration). |
| | `ponytail` | Pragmatic senior dev mode: simplest complete solution, YAGNI, zero overengineering, minimal code footprint. |
| | `ponytail-review` | Pragmatic, plain-language code review assessing correctness, safety, load resilience, and bloat. |
| | `ponytail-audit` | Whole-repository audit identifying real bugs, risk, performance bottlenecks, and bloat to eliminate. |
| | `ponytail-debt` | Generating a debt ledger of all deferred `shortcut:` / `ponytail:` comments across the repo. |
| | `karpathy-guidelines` | Behavioral guidelines to reduce LLM coding mistakes: think before coding, simplicity first (KISS), surgical changes, and verifiable goal-driven execution. |
| **UX/UI & Frontend Design** | `stitch-angular-architect` | Master frontend workflow for Angular 22+ SSR/CSR: 3-pass workflow orchestrating Stitch, `impeccable`, and `frontend-design`. |
| | `impeccable` | Crafting, auditing, critiquing, and polishing UI: hierarchy, spacing, typography, contrast, motion, and accessibility. |
| | `frontend-design` | Defining distinctive, intentional visual design, color palettes, typography, and styling outside default templates. |
| | `gemini-frontend-design` | Designing and building polished websites and web apps tailored to the brief: layout, color, typography, custom imagery, and motion. |
| | `ui-ux-pro-max` | UI/UX design intelligence with searchable local data (styles, palettes, font pairings, UX guidelines, icons, chart types, stack guides) for pages, components, accessibility, responsive layout, and design systems. |
| | `design-taste-frontend` | Anti-slop frontend skill (tasteskill): professional company sites with plain copy, one system, hero and section discipline, and a checker plus finish gate run in a real browser. |
| **Testing & Debugging** | `test-driven-development` | Writing tests before implementation (TDD Red-Green-Refactor) with minimal passing code. |
| | `systematic-debugging` | Investigating bugs or test failures: trace, isolate root cause, formulate hypotheses before attempting fixes. |
| | `investigate-first` | Diagnosing ambiguous failures, intermittent errors, or performance regressions before editing. |
| | `playwright-best-practices` | Writing, fixing, and maintaining Playwright E2E/UI/API tests (auth flows, mocks, CI stability, timeouts). |
| | `verification-before-completion` | Mandatory verification: running test suites and CI checks to obtain evidence before claiming work is done. |
| **Workflows, Multi-Agent & Git** | `git-flow` | Standard Git Flow: base `dev`, naming `feat/<nombre-de-la-feature>` or `fix/<nombre-de-la-feature>`, dedicated remote tracking (`git push -u origin`), PR integration to `dev`. |
| | `subagent-driven-development` | Orchestrating implementer/reviewer loops using subagents for plan execution. |
| | `dispatching-parallel-agents` | Spawning concurrent, independent subagents for orthogonal tasks without shared state. |
| | `using-git-worktrees` | Creating isolated git worktrees for parallel branches or experimental work without dirtying the working directory. |
| | `finishing-a-development-branch` | Branch wrap-up, final validation, squash/rebase decisions, and PR creation. |
| | `requesting-code-review` | Authoring rigorous, context-rich code review requests with verification evidence. |
| | `receiving-code-review` | Evaluating and addressing code review feedback with technical rigor and verification. |
| **Obsidian Second Brain & PKM** | `obsidian-markdown` | Formatting notes with YAML frontmatter, `[[wikilinks]]`, callouts, and embeds in `SymbioLinkBrain/` (Rule 07). |
| | `obsidian-cli` | Operating headlessly on the Obsidian vault via CLI (searching, property management, note indexing). |
| | `json-canvas` | Creating and editing `.canvas` mind maps and system topology graphs in `SymbioLinkBrain/05-Canvas/`. |
| | `obsidian-bases` | Designing and querying structured database views (`.base` files) in `SymbioLinkBrain/06-Bases/`. |
| **Meta & Utility** | `using-superpowers` | Central routing and discovery guide for disciplined engineering skills. |
| | `writing-skills` | Authoring, testing, and documenting new agent skills. |
| | `diagnosing-superpowers` | Diagnosing failed agent sessions, repeated work, or skill execution drift. |
| | `caveman` | Terse communication mode (`/caveman`): concise answers retaining all technical substance. |
| | `ultracave` | Maximum token compression mode (`/ultracave`). |
