#!/usr/bin/env bash
# ==============================================================================
# SymbioLink / SymbioLink Monorepo - Setup & Patch Skills Script
# Arquitectura: DDD, CQRS, SOLID, Multi-Schema SQL/NoSQL, SonarQube Rating A
# Idempotente: instala skills oficiales, inyecta overrides arquitectónicos y verifica.
# ==============================================================================

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
AGENTS_SKILLS_DIR="${ROOT_DIR}/.agents/skills"
AGENT_SKILLS_DIR="${ROOT_DIR}/.agent/skills"
CURSOR_SKILLS_DIR="${ROOT_DIR}/.cursor/skills"

echo "=========================================================="
echo "🚀 [SymbioLink] Iniciando aprovisionamiento y parcheo de skills"
echo "📂 Directorio raíz: ${ROOT_DIR}"
echo "=========================================================="

mkdir -p "${AGENTS_SKILLS_DIR}"
mkdir -p "${AGENT_SKILLS_DIR}"
mkdir -p "${CURSOR_SKILLS_DIR}"

# ------------------------------------------------------------------------------
# 1. INSTALACIÓN DE SKILLS OFICIALES (Idempotente)
# ------------------------------------------------------------------------------
install_skill_if_missing() {
  local skill_name="$1"
  local install_cmd="$2"

  if [ -f "${AGENTS_SKILLS_DIR}/${skill_name}/SKILL.md" ]; then
    echo "✓ [Skip] Skill '${skill_name}' ya está presente en .agents/skills"
  else
    echo "⬇ Instalando '${skill_name}'..."
    eval "${install_cmd}" || {
      echo "⚠ Advertencia al ejecutar '${install_cmd}', verificando existencia..."
    }
  fi
}

echo ""
echo "📦 Verificando/Instalando paquetes de skills..."
install_skill_if_missing "caveman" "npx --yes skills add JuliusBrussee/caveman -y"
install_skill_if_missing "ponytail" "npx --yes skills add DietrichGebert/ponytail -y"
install_skill_if_missing "ui-ux-pro-max" "npx --yes skills add nextlevelbuilder/ui-ux-pro-max-skill --skill ui-ux-pro-max -y"
install_skill_if_missing "frontend-design" "npx --yes skills add anthropics/skills --skill frontend-design -y"
install_skill_if_missing "clean-code-principles" "npx --yes skills add https://github.com/asyrafhussin/agent-skills --skill clean-code-principles -y"

# clean-architecture (fallback wondelai si orchestkit mapea a architecture-patterns)
if [ ! -f "${AGENTS_SKILLS_DIR}/clean-architecture/SKILL.md" ]; then
  npx --yes skills add wondelai/skills --skill clean-architecture -y || true
fi

# kepano/obsidian-skills (Segundo Cerebro / PKM)
install_skill_if_missing "obsidian-markdown" "npx --yes skills add kepano/obsidian-skills -y"

# currents-dev/playwright-best-practices-skill (Testing E2E / UI)
install_skill_if_missing "playwright-best-practices" "npx --yes skills add https://github.com/currents-dev/playwright-best-practices-skill -y"

# ------------------------------------------------------------------------------
# 2. DEFINICIÓN DE OVERRIDES ARQUITECTÓNICOS
# ------------------------------------------------------------------------------
OVERRIDE_HEADER="## SYMBIOLINK ARCHITECTURAL OVERRIDES (NON-NEGOTIABLE)"

patch_skill_override() {
  local file_path="$1"
  local override_content="$2"

  if [ ! -f "${file_path}" ]; then
    echo "⚠ Archivo no encontrado para parchear: ${file_path}"
    return 1
  fi

  if grep -qF "${OVERRIDE_HEADER}" "${file_path}"; then
    echo "✓ [Protegido] ${file_path} ya contiene los overrides de SymbioLink."
  else
    echo "🔧 Inyectando overrides arquitectónicos en: ${file_path}"
    printf "\n---\n\n%s\n\n%s\n" "${OVERRIDE_HEADER}" "${override_content}" >> "${file_path}"
  fi
}

# --- Bloque 1: CAVEMAN ---
CAVEMAN_OVERRIDE='1. **Ámbito Restringido de Compresión:**
   - La compresión telegráfica aplica **ÚNICAMENTE** a la explicación en prosa del chat para optimizar la ventana de contexto y ahorrar ~65% de tokens de salida.
2. **Prohibición Absoluta de Abreviaturas en Código:**
   - **PROHIBIDO** abreviar, truncar o recortar identificadores dentro de bloques de código o archivos fuente.
   - Todo identificador en TypeScript, Java, Python o SQL debe cumplir con el Capítulo 2 de Clean Code: nombres pronunciables, buscables, autodescriptivos que revelen la intención y sin codificaciones (no notación húngara, sin prefijos innecesarios).
3. **Preservación Crítica de Seguridad y Lógica:**
   - Mantener intactas todas las negaciones (`not`, `never`, `no`, `only`, `except`), aserciones lógicas y advertencias de seguridad sin condensarlas ni omitirlas.'

# --- Bloque 2: PONYTAIL & PONYTAIL-REVIEW ---
PONYTAIL_OVERRIDE='1. **Escalera de 7 Peldaños y Reducción de Complejidad:**
   - Aplicar estrictamente la escalera de 7 peldaños de ponytail para prohibir la instalación de librerías externas innecesarias y reducir código dentro de los métodos (funciones <= 20 líneas, complejidad cognitiva SonarQube <= 8).
2. **Excepción Arquitectónica Inmutable (4 Reglas de Diseño Sencillo de Kent Beck):**
   - **PROHIBICIÓN ABSOLUTA:** Ponytail tiene terminantemente PROHIBIDO eliminar, fusionar o aplanar las fronteras arquitectónicas de Clean Architecture y Domain-Driven Design (DDD).
   - Se debe mantener obligatoriamente:
     - Interfaces y Puertos desacoplados en `domain/port/`.
     - Adaptadores de Infraestructura (`infrastructure/persistence/`, `infrastructure/adapter/`).
     - Value Objects y DTOs inmutables de frontera.
     - Tablas técnicas de persistencia (`outbox_events`, `inbox_events`).
     - Separación estricta entre Smart Containers (`containers/`) y Dumb Components (`components/`).
   - **Jerarquía de Prioridades:** La expresividad de negocio, las pruebas unitarias F.I.R.S.T. y el desacoplamiento mediante el Principio de Inversión de Dependencias (DIP) tienen prioridad superior sobre la reducción del número de clases o archivos.'

# --- Bloque 3: CLEAN CODE PRINCIPLES & CLEAN ARCHITECTURE ---
CLEAN_ARCH_OVERRIDE='1. **Tipado Estricto:**
   - **PROHIBICIÓN ABSOLUTA** del tipo `any` en TypeScript (`strict: true` obligatorio en todo el proyecto). Usar tipos discriminados, genéricos o `unknown` respaldado por Type Guards.
2. **Parámetros Limpios y Cero Nulos:**
   - **PROHIBICIÓN ABSOLUTA** de argumentos booleanos (flag arguments) en funciones o constructores. Separar en métodos semánticos independientes.
   - **PROHIBIDO** retornar o pasar `null` entre capas; usar obligatoriamente `Optional<T>` (Java), `T | undefined` / `Result` (TypeScript) o Patrón de Caso Especial / Null Object (Python).
3. **Segregación Estricta de Comandos y Consultas (CQS / CQRS):**
   - Un método muta estado o retorna datos, nunca ambos. Los Comandos retornan `void` o el ID inmutable creado; las Consultas son puramente idempotentes y libres de efectos secundarios.
4. **Seguridad Defensiva e Infraestructura Zero-Trust:**
   - **CORS por Lista Blanca:** Prohibido `origin: '\''*'\''`; lista blanca explícita parametrizada por variables de entorno.
   - **Secretos Dinámicos:** Claves JWT inyectadas dinámicamente por entorno (mínimo 256 bits simétricos o pares asimétricos RS256/EdDSA).
   - **Aislamiento Multi-Schema:** Prohibido el esquema `public`. Tablas segregadas en esquemas `*_core`, `*_infra` y `extensions`. Nombres y credenciales de bases de datos ofuscados.
   - **Aislamiento de Puertos Docker:** Uso exclusivo de directivas `expose` internas para microservicios; solo el Gateway (`api-gateway`) publica puertos al exterior.
   - **Mitigación Anti-IDOR:** Validación obligatoria en toda consulta o mutación mediante la tupla `(profileId, accountId)` / `(id, accountId)`.'

# --- Bloque 4: UI/UX PRO MAX & FRONTEND DESIGN ---
UI_OVERRIDE='1. **Stack de Frontend Obligatorio:**
   - Angular 21+ 100% Standalone (`standalone: true`, `imports: [...]`), prohibido `NgModule`.
   - Reactividad con Angular Signals (`signal`, `computed`, `effect`, `input.required()`, `output()`).
2. **Separación Estricta de Componentes:**
   - **Smart Containers (`containers/`):** Patrón Mediator, inyección de HTTP y control exhaustivo de máquina de estados: `LOADING | LOADED | EMPTY | QUOTA_LOCKED_403 | ERROR`.
   - **Dumb Presentation Components (`components/`):** `ChangeDetectionStrategy.OnPush`, inputs reactivos inmutables, outputs semánticos sin booleanos y CERO inyección de servicios HTTP o dependencias de infraestructura.
3. **Estrategia SEO y Renderizado Híbrido:**
   - SSR (`@angular/ssr`) OBLIGATORIO en la fachada pública `/:username` con generación dinámica de OpenGraph y microdatos JSON-LD (`schema.org/ProfilePage`).
   - CSR puro con `<meta name="robots" content="noindex, nofollow">` en `/dashboard/**` y `/admin/**`.'

# --- Bloque 5: PLAYWRIGHT BEST PRACTICES ---
PLAYWRIGHT_OVERRIDE='1. **Zero-Trust en Tests E2E:**
   - Los tests solo atacan servicios locales a traves del `api-gateway`; cero secretos, JWT o credenciales hardcodeadas (variables de entorno, `.env.example` sin valores reales, datos con `crypto.randomUUID()`).
2. **Contrato Dual SSR / CSR:**
   - Cubrir la fachada publica SSR `/:username` (HTML, OpenGraph, JSON-LD) y el dashboard CSR `/dashboard/**` por separado, incluyendo el estado `QUOTA_LOCKED_403` y errores RFC 9457 (`ProblemDetails`, obsoletes RFC 7807).
3. **Estabilidad y Calidad:**
   - Selectores por rol o `data-testid` y esperas web-first; prohibido `waitForTimeout`. Page Objects sin logica de negocio, funciones <= 20 lineas, archivos `kebab-case` (`*.e2e.spec.ts`, `*.page.ts`, `*.fixture.ts`).'

# ------------------------------------------------------------------------------
# 3. APLICACIÓN DE PARCHES
# ------------------------------------------------------------------------------
echo ""
echo "🛠 Aplicando parches arquitectónicos en .agents/skills/..."
patch_skill_override "${AGENTS_SKILLS_DIR}/caveman/SKILL.md" "${CAVEMAN_OVERRIDE}"
patch_skill_override "${AGENTS_SKILLS_DIR}/ponytail/SKILL.md" "${PONYTAIL_OVERRIDE}"
if [ -f "${AGENTS_SKILLS_DIR}/ponytail-review/SKILL.md" ]; then
  patch_skill_override "${AGENTS_SKILLS_DIR}/ponytail-review/SKILL.md" "${PONYTAIL_OVERRIDE}"
fi
patch_skill_override "${AGENTS_SKILLS_DIR}/clean-code-principles/SKILL.md" "${CLEAN_ARCH_OVERRIDE}"
patch_skill_override "${AGENTS_SKILLS_DIR}/clean-architecture/SKILL.md" "${CLEAN_ARCH_OVERRIDE}"
patch_skill_override "${AGENTS_SKILLS_DIR}/ui-ux-pro-max/SKILL.md" "${UI_OVERRIDE}"
patch_skill_override "${AGENTS_SKILLS_DIR}/frontend-design/SKILL.md" "${UI_OVERRIDE}"
patch_skill_override "${AGENTS_SKILLS_DIR}/playwright-best-practices/SKILL.md" "${PLAYWRIGHT_OVERRIDE}"

# ------------------------------------------------------------------------------
# 4. SINCRONIZACIÓN MULTI-AGENTE (.agents -> .agent y .cursor)
# ------------------------------------------------------------------------------
echo ""
echo "🔄 Sincronizando skills hacia .agent/skills/ y .cursor/skills/..."

TARGET_SKILLS=(
  "caveman"
  "ponytail"
  "ponytail-review"
  "ui-ux-pro-max"
  "frontend-design"
  "clean-code-principles"
  "clean-architecture"
  "stitch-angular-architect"
  "obsidian-markdown"
  "obsidian-cli"
  "json-canvas"
  "obsidian-bases"
  "playwright-best-practices"
  "defuddle"
  "knap"
)

for skill in "${TARGET_SKILLS[@]}"; do
  if [ -d "${AGENTS_SKILLS_DIR}/${skill}" ]; then
    mkdir -p "${AGENT_SKILLS_DIR}/${skill}"
    mkdir -p "${CURSOR_SKILLS_DIR}/${skill}"
    cp -r "${AGENTS_SKILLS_DIR}/${skill}/"* "${AGENT_SKILLS_DIR}/${skill}/"
    cp -r "${AGENTS_SKILLS_DIR}/${skill}/"* "${CURSOR_SKILLS_DIR}/${skill}/"
    echo "  → '${skill}' sincronizado en .agent y .cursor"
  fi
done

# ------------------------------------------------------------------------------
# 5. VERIFICACIÓN DE INTEGRIDAD
# ------------------------------------------------------------------------------
echo ""
echo "🔍 =========================================================="
echo "🔍 VERIFICACIÓN DE REGLAS DE BLINDAJE ARQUITECTÓNICO"
echo "🔍 =========================================================="

ALL_PASSED=true

verify_skill_override() {
  local skill_name="$1"
  local check_file="${AGENTS_SKILLS_DIR}/${skill_name}/SKILL.md"

  if [ ! -f "${check_file}" ]; then
    echo "❌ [FAIL] ${skill_name}: Archivo no existe (${check_file})"
    ALL_PASSED=false
    return
  fi

  if grep -qF "${OVERRIDE_HEADER}" "${check_file}"; then
    echo "✅ [PASS] ${skill_name}: Overrides inyectados y validados correctamente."
  else
    echo "❌ [FAIL] ${skill_name}: Falta sección ${OVERRIDE_HEADER}"
    ALL_PASSED=false
  fi
}

for skill in "${TARGET_SKILLS[@]}"; do
  verify_skill_override "${skill}"
done

echo "----------------------------------------------------------"
if [ "$ALL_PASSED" = true ]; then
  echo "🎯 RESULTADO: Todas las skills cumplen con las directivas de SymbioLink."
  exit 0
else
  echo "❌ ERROR: Una o más skills no pasaron la verificación arquitectónica."
  exit 1
fi
