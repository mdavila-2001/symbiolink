---
title: "Área: Gobernanza de Convenciones de Código y Nomenclatura Políglota"
type: concept
status: permanent
tags:
  - architecture/governance
  - conventions/naming
  - tooling/editorconfig
  - testing/playwright
aliases:
  - "Convenciones de Código"
  - "Naming Conventions SymbioLink"
date: 2026-10-16
updated: 2026-10-16
related:
  - "[[MOC-SymbioLink]]"
  - "[[Gobernanza-Scaffolding-CLI-Frameworks]]"
  - "[[Arquitectura-Microservicios-DDD]]"
  - "[[Seguridad-Zero-Trust-y-Anti-IDOR]]"
  - "[[Persistencia-Multi-Schema-SQL-NoSQL]]"
  - "[[Estrategia-Frontend-Angular-SSR-CSR]]"
  - "[[Diseno-Simple-Anti-Sobreingenieria-Ponytail]]"
---

# 🧾 Área: Gobernanza de Convenciones de Código y Nomenclatura Políglota (SymbioLink)

El monorepo mezcla Java, Python, TypeScript y SQL. Sin un estándar único de nombres y formato, cada servicio deriva hacia su propio estilo y los renombrados masivos aparecen tarde y caros. Esta área fija **cómo se nombran los archivos, cómo se escribe cada identificador y cómo se formatea el código**.

> [!NOTE] Fuente de verdad
> La regla ejecutable es `.agents/rules/09-convenciones-codigo.mdc`; los manifiestos `AGENTS.md` y `CLAUDE.md` (sección 4.3 a 4.5) la resumen y el formato lo aplica el `.editorconfig` de la raíz. Los límites de Clean Code viven en la regla `00-constitucion-arquitecto` y los de SonarQube en `06-calidad-sonarqube-zero-warnings`; esta nota no los duplica.

---

## 🗂️ 1. Matriz de nomenclatura de archivos

| Ecosistema | Extensión | Caso | Ejemplos |
| :--- | :--- | :--- | :--- |
| **Java 21** | `.java` | `PascalCase` (igual al tipo público) | `UserProfile.java`, `RegisterAccountUseCase.java`, `JpaProfileRepositoryAdapter.java` |
| **Python 3.12** | `.py` | `snake_case` | `media_processor.py`, `plan_quota_service.py` |
| **SQL** | `.sql` | `snake_case` | `v1_create_identity_schema.sql` |
| **TypeScript (Angular 21 y NestJS)** | `.ts` | `kebab-case` + sufijo de rol | `auth-session.guard.ts`, `profile-card.component.ts`, `update-theme.dto.ts` |

```mermaid
flowchart TD
    Nuevo["Nuevo archivo"] --> Lang{"¿Lenguaje?"}
    Lang -->|Java| J["PascalCase = tipo público"]
    Lang -->|Python / SQL| P["snake_case"]
    Lang -->|TypeScript| T["kebab-case + .rol.ts"]
    J --> Fmt["Formato: .editorconfig"]
    P --> Fmt
    T --> Fmt
```

> [!WARNING] Excepciones impuestas por herramientas
> No se renombran `package-info.java`, `__init__.py`, `manage.py`, `conftest.py`, `index.ts` (barrel de la regla 08), `main.ts`, `app.config.ts` ni `.gitkeep`. Forzar el patrón rompería el descubrimiento del framework.

---

## 🔤 2. Casing por ecosistema

| Concepto | Java | Python | TypeScript | SQL |
| :--- | :--- | :--- | :--- | :--- |
| Clases, tipos, interfaces | `PascalCase` | `PascalCase` | `PascalCase` | n/a |
| Métodos y funciones | `camelCase` | `snake_case` | `camelCase` | `snake_case` |
| Variables y atributos | `camelCase` | `snake_case` | `camelCase` | `snake_case` |
| Constantes | `SCREAMING_SNAKE_CASE` | `SCREAMING_SNAKE_CASE` | `SCREAMING_SNAKE_CASE` | n/a |

- **Java:** sin prefijo `I` en interfaces; se nombra por rol (`ProfileRepository` como puerto, `JpaProfileRepositoryAdapter` como adaptador). Value Objects como `record`; `domain/` sin Spring ni JPA.
- **Python:** tipado 100 % con `mypy --strict`; Value Objects con `@dataclass(frozen=True)`.
- **TypeScript:** componentes Dumb con `ChangeDetectionStrategy.OnPush` y Signals nativos (ver [[Estrategia-Frontend-Angular-SSR-CSR]]).
- **SQL:** tablas y columnas en `snake_case`, esquema `public` prohibido, solo `*_core` y `*_infra`, claves primarias `UUID` con `gen_random_uuid()` (ver [[Persistencia-Multi-Schema-SQL-NoSQL]]).

> [!TIP] Correcto frente a incorrecto
> - ✅ `ProfileRepository.java`, `media_processor.py`, `auth-session.guard.ts`, `profile_core.user_profile`
> - ❌ `IProfileRepository.java`, `mediaProcessor.py`, `AuthSessionGuard.ts`, `public.UserProfile`

---

## 🧪 3. Nomenclatura de tests y skill de Playwright

| Tipo | Patrón |
| :--- | :--- |
| Unitario TypeScript | `<nombre>.<rol>.spec.ts` junto al fuente |
| E2E (Playwright) | `<flujo>.e2e.spec.ts` en `apps/web-client/e2e/` |
| Page Object y fixture | `<nombre>.page.ts`, `<nombre>.fixture.ts` |
| Python | `test_<modulo>.py` |
| Java | `<Clase>Test.java` |

La skill `playwright-best-practices` (instalada desde la comunidad y parcheada con los overrides de SymbioLink) guía los tests E2E: sin secretos hardcodeados, cobertura separada de la fachada SSR `/:username` y del dashboard CSR, y esperas web-first sin `waitForTimeout`.

---

## 🔐 4. Convenciones transversales

- **Git:** Conventional Commits `<tipo>(<scope>): <descripción en imperativo>` y ramas `feat|fix|refactor/<servicio>-<resumen-kebab>`.
- **Errores REST:** RFC 9457 `ProblemDetails` (obsoleta a RFC 7807).
- **Anti-IDOR:** tupla `(id, accountId)` en toda lectura y mutación (ver [[Seguridad-Zero-Trust-y-Anti-IDOR]]).
- **Clean Code:** funciones de hasta 20 líneas, máximo 3 parámetros, CQS y cero `null`/`None` (ver [[Diseno-Simple-Anti-Sobreingenieria-Ponytail]]).

---

## 📐 5. Formato (`.editorconfig`)

UTF-8, saltos LF, sin espacios finales. Dos espacios en TypeScript y JSON; cuatro en Java, Python y SQL.

> [!NOTE] Decisión abierta
> El enunciado no fijaba la sangría de SQL; se adoptaron 4 espacios para alinear los DDL multilínea. Es un cambio de una línea en `.editorconfig` si se prefieren 2.

Relacionado con la generación de archivos: [[Gobernanza-Scaffolding-CLI-Frameworks]] y la arquitectura de servicios en [[Arquitectura-Microservicios-DDD]]. Índice maestro: [[MOC-SymbioLink]].
