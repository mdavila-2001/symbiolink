# SymbioLink — Design System & UI/UX Architecture (`DESIGN.md`)

**Proyecto:** SymbioLink — Enterprise Bio-Link & Digital Presence (`apps/symbiolink-web-client`)  
**Stitch Project ID:** `projects/17511111020017948289`  
**Versión vigente:** v5.0 · **Linktree Modern Creator** (Rediseño integral desde cero con `ui-ux-pro-max` + `modern-web-guidance`: lienzo `#F3F3F1`, rail blanco `#FFFFFF` con íconos SVG, acento **Creator Violet** `#6D28D9`, tarjetas pill `20px`, auth split-screen y preview en marco realista sobre dot-grid)  
**Framework:** Angular 22+ (`standalone: true`, Signals `input()` / `output()` / `signal()` / `computed()`, `ChangeDetectionStrategy.OnPush`, SSR/CSR Híbrido)  
**Estándar Estético:** `ui-ux-pro-max` + `modern-web-guidance` + `design-taste-frontend`

---

## 1. Filosofía Estética, Tokens v4.3 y Arquitectura del Dashboard

El sistema visual de SymbioLink se divide estrictamente en **dos zonas de renderizado** y obedece las leyes anti-slop de `gemini-frontend-design`:

| Zona | Rutas | Motor | Dirección Visual | Reglas Aplicadas |
| :--- | :--- | :--- | :--- | :--- |
| **Zona A (Fachada Pública)** | `/:username` | **Angular SSR** (`RenderMode.Server`) | **`quiet-instrument`** (*seed `335689828`*) | Columna única centrada (`--sl-public-column-width: 520px`), un solo `<h1>` claro en primera pantalla, titulares $\le 2$ líneas, **cero eyebrows**, **cero numeración 01/02/03**, **cero gradientes SaaS**, **cero sombras pesadas en reposo**, **cero glass/blur**, **cero monospace** fuera de `<code>`, separación por bloques de tono y ritmo vertical limpio. |
| **Zona B (Estudio del Creador y Admin)** | `/auth/**`, `/dashboard/**`, `/admin/**` | **Angular CSR Puro** (`RenderMode.Client` + `<meta name="robots" content="noindex, nofollow">`) | **Linktree Modern Creator** | Rail lateral blanco (`--sl-color-sidebar-width: 240px`, `#FFFFFF`, compartido por `/dashboard`, `/dashboard/stats` y `/admin`) con íconos SVG y píldoras activas violeta (`#F3EEFF` / `#6D28D9`), lienzo cálido `#F3F3F1`, barra superior sticky con URL pill, tarjetas táctiles `20px` (`--sl-radius-lg`), tipografía **`Outfit` + `DM Sans`** con `.sl-tabular`, auth split-screen (`#161124`) y device preview realista sobre dot-grid. |

> [!IMPORTANT]
> **Prohibiciones estéticas permanentes:**
> - **Cero fondos beige/indigo SaaS ni halos neón** en el estudio. `--sl-color-primary` (`#0F4C81`) actúa únicamente como acento puntual (acciones primarias, estado activo y foco), nunca como superficie decorativa dominante.
> - **Cero badges decorativos ni puntos LIVE sintéticos:** la metadata de filas, plantillas, redes y planes se expresa con jerarquía tipográfica limpia, reservando badges exclusivamente para estado semántico en tarjetas o controles reales.
> - **Cero `px`, `rem` o `#hex` sueltos** en estilos de componente cuando exista o proceda definir un token `--sl-*` en `:root` de [`src/styles.css`](file:///c:/NUR/Web%20III/symbiolink/apps/symbiolink-web-client/src/styles.css).
> - **Cero fuentes monospace** en badges, slugs o contadores; usar `--sl-font-sans` (`Plus Jakarta Sans`, `Inter`) con `.sl-tabular`.

### 1.1. La Idea y el Dispositivo en Vivo (*One Live Thing*)
- **Sentencia de Idea:**
  > En SymbioLink, **el árbol tipado de enlaces y tokens BSON (`$jsonSchema`) de un creador** se convierte en **un instrumento editorial silencioso en la fachada pública (`/:username`) y en un espejo reactivo en tiempo real (`LiveDevicePreviewComponent`, 0 ms de latencia mediante Signals) dentro del estudio**.
- **Comportamiento:**
  - En **Zona B (`/dashboard`)** (en las pestañas con stage activo): `LiveDevicePreviewComponent` (`[data-ui="live-mobile-device-preview"]`) refleja al instante cambios de tema (incluyendo previsualización efímera sin mutar servidor), cambios de perfil y nodos activos sin recargar la página.
  - En **Zona A (`/:username`)**: renderiza SSR con enlaces verificados `/go/:id` (redirección HTTP 302 con telemetría unificada para `LINK` y `SOCIAL` según ADR-018), OpenGraph y JSON-LD `ProfilePage`.

### 1.2. Arquitectura Espacial del Dashboard (`/dashboard`)
El contenedor inteligente `DashboardHomeContainerComponent` mantiene permanente el **sidebar izquierdo Obsidian (`DashboardNavbarComponent`, `244px`)** a la izquierda (colapsado a cabecera superior apilada por debajo de `768 px`) y adapta el área `.studio__main` (`max-width: 1520px`) según la intención de cada pestaña:

| Pestaña (`StudioSectionTab`) | Etiqueta UI | Distribución Aprobada | Preview (`app-live-device-preview`) | Inspector / Estudio Derecho |
| :--- | :--- | :--- | :---: | :---: |
| **`LINKS`** | *Árbol de enlaces* | **2 columnas amplias**: `[Editor Enlaces \| Stage Preview]` + botón copiar URL pública | Sí (sticky en desktop, toggle en móvil) | **No** *(libera ancho para filas de enlace)* |
| **`BLOCKS`** | *Bloques de contenido* | Editor + Stage + Inspector contextual | Sí (`interactive`) | Sí (`StudioInspector` / `Estilo`) |
| **`THEMES`** | *Catálogo de temas* | **2 columnas amplias**: `[Editor Catálogo \| Stage Preview]` | Sí (sticky a la derecha) | **No** *(libera ancho para galería 2-up)* |
| **`PROFILE`** | *Perfil y redes* | **2 columnas amplias**: `[Editor Sub-pestañas \| Stage Preview]` | Sí (sticky a la derecha) | **No** *(evita formularios duplicados)* |
| **`DESIGN`** | *Diseño Canva* | Editor de tokens + Stage + Inspector de diseño | Sí (`interactive`) | Sí (`StudioDesignPanel` / `StudioInspector`) |

### 1.3. Reglas de Presupuesto CSS, Calidad y Responsive
- **Presupuestos de compilación (`angular.json`):** `anyComponentStyle` máx. warning **`4.00 kB`** / máx. error **`8.00 kB`**; bundle inicial máx. warning **`500 kB`** / error **`1 MB`**. Todo sub-organismo nuevo o refactorizado cuyo CSS crezca debe extraerse en componentes Dumb cohesionados (`onPush`) por debajo de `4.00 kB`.
- **Breakpoints obligatorios (`src/styles.css`):**
  - **Desktop amplio:** `>= 1380 px` (sidebar `244 px` + contenido 2 columnas o 3 columnas en `DESIGN`/`BLOCKS`).
  - **Desktop compacto / Portátil:** `1025 px – 1379 px` (sidebar `244 px` + `[Editor 1fr | Stage 360–420 px]` en `THEMES`/`PROFILE`, evitando comprimir el área de trabajo por debajo de `460 px`).
  - **Tablet:** `769 px – 1024 px` (sidebar `244 px` + área de trabajo apilada a 1 columna con Stage compacto debajo o accesible).
  - **Móvil:** `<= 768 px` (sidebar pasa a fila/bloque superior apilado; tarjetas y formularios a 1 columna con botones $\ge 44\text{ px}$ `--sl-touch-target` y acciones full-width bajo `640 px`).
- **Puerta de accesibilidad y diseño:** `src/design-tokens.spec.ts` valida que todo `var(--sl-*)` referenciado exista en `:root` de `src/styles.css` y cumpla ratio de contraste **WCAG AA $\ge$ 4.5:1** en texto y **$\ge$ 3:1** en bordes/controles (`WCAG 1.4.11`).

---

## 2. Tokens, Catálogo de Temas, Contrato de 8 Estados y Onboarding

### 2.1. Tokens Globales del Estudio (Zona B — `:root` de `src/styles.css`)
**Fuente única:** `:root` en [`src/styles.css`](file:///c:/Users/LAURA/Desktop/symbiolink/apps/symbiolink-web-client/src/styles.css). Si un módulo necesita un nuevo valor reutilizable, debe definirse primero en `src/styles.css` y verificarse con `src/design-tokens.spec.ts`.

| Grupo | Prefijo / Variables | Responsabilidad |
| :--- | :--- | :--- |
| Superficies e Ink | `--sl-color-canvas`, `--sl-color-surface*`, `--sl-color-ink*`, `--sl-color-obsidian*` | Jerarquía Gallery Stone (`#F6F7F9`) + sidebar Obsidian (`#0D131C`) con contraste AA validado |
| Acentos y Estados | `--sl-color-primary*`, `--sl-color-lime*`, `--sl-color-success*`, `--sl-color-warning*`, `--sl-color-danger*` | Deep Marine Cobalt (`#0F4C81`), Lime de barra lateral y estados semánticos coherentes |
| Tipografía | `--sl-font-sans`, `--sl-font-serif`, `--sl-text-xs` (`12px`) a `--sl-text-display`, `--sl-weight-*`, `--sl-leading-*` | Piso de lectura secundaria `--sl-text-sm` (`13px`); `.sl-tabular` para cifras |
| Espaciado y Geometría | `--sl-space-0-5` (`2px`) a `--sl-space-30` (`120px`), `--sl-radius-*`, `--sl-border-width*` | Retícula base 4 px y elevaciones suaves (`--sl-shadow-card`, `--sl-shadow-device`) |
| Controles y Layout | `--sl-control-xs` (`32px`) a `--sl-control-lg` (`40px`), `--sl-touch-target` (`44px`), `--sl-sidebar-width` (`244px`) | Objetivos táctiles móviles obligatorios `>= 44x44px` |
| Movimiento | `--sl-duration-*`, `--sl-ease-*`, `--sl-stagger-step` | Desactivado automáticamente bajo `@media (prefers-reduced-motion: reduce)` |
| Tema Público Zona A | `--theme-*` | Valores por defecto (*Gallery Stone + Marine Cobalt*) reemplazados por `ThemeEngineService` |

---

### 2.2. Catálogo de Temas y Esquema BSON `$jsonSchema` (MongoDB Atlas $\rightarrow$ Zona A)
`ms-template` valida mediante `$jsonSchema` que cada plantilla contenga hexadecimales estrictos (`^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{8})$`) en `tokens.global`, `tokens.card`, `tokens.button` y `tokens.avatar`. Además del catálogo dinámico persistido en BD, `ThemeEngineService` incluye **8 temas fundacionales** de arranque rápido (`FOUNDATIONAL_TEMPLATES`), respetando ADR-018 (`BASICO` solo puede **aplicar/guardar** temas gratuitos permitidos; `PRO` y `ULTRA` desbloquean temas premium y `1`/`5` diseños personalizados en `DESIGN`):

| Tema (`id`) | Alias en Estudio | Categoría | Acceso | Tono Base | Fondo / Tinta / Acento | Botón / Animación |
| :--- | :--- | :--- | :---: | :---: | :--- | :--- |
| **`minimal`** | Archival Porcelain | `MINIMAL` | Básico (Gratis) | Claro | `#FAF9F5` / `#14181F` / `#4F46E5` | `SOLID` · `14px` · `FADE` |
| **`dark`** | Carbon Slate Studio | `DARK` | Básico (Gratis) | Oscuro | `#0B0F19` / `#F8FAFC` / `#10B981` | `SOLID` · `8px` · `FADE` |
| **`creator`** | Estudio Creador | `CREATOR` | **PRO** | Claro | `#FFF1F2` / `#1F2937` / `#E11D48` | `SOFT` · `9999px` · `BOUNCE` |
| **`professional`** | Executive Slate | `PROFESSIONAL` | **PRO** | Claro | `#F8FAFC` / `#0F172A` / `#1E3A8A` | `OUTLINE` · `4px` · `NONE` |
| **`obsidian-neon`** | Obsidian Neon | `DARK` | **PRO** | Oscuro | `#05070E` / `#F8FAFC` / `#38BDF8` | `OUTLINE` · `10px` · `PULSE` |
| **`sunset-editorial`** | Sunset Editorial | `CREATOR` | **PRO** | Claro | `#FFF7ED` / `#291509` / `#C2410C` | `SOFT` · `12px` · `FADE` |
| **`glass-aurora`** | Glass Aurora | `CREATOR` | **PRO** | Oscuro | `#042F2E` / `#ECFDF5` / `#2DD4BF` | `GHOST` · `9999px` · `SHIMMER` |
| **`studio-mono`** | Studio Mono | `PROFESSIONAL` | **PRO** | Claro | `#F4F4F5` / `#09090B` / `#18181B` | `SOLID` · `4px` · `NONE` |

#### Mapeo Determinista BSON $\rightarrow$ Variables CSS (`toThemeCssVariables`)
```typescript
'--theme-bg': tokens.global.backgroundColor,
'--theme-ink': tokens.global.textColor,
'--theme-accent': tokens.global.accentColor,
'--theme-font': tokens.global.fontFamily,
'--theme-card-bg': tokens.card.backgroundColor,
'--theme-card-ink': tokens.card.textColor,
'--theme-card-border': tokens.card.borderColor,
'--theme-card-shadow': tokens.card.shadow,
'--theme-card-radius': tokens.card.borderRadius,
'--theme-btn-bg': resolveButtonBgVar(tokens.button, safeButtonBg),
'--theme-btn-ink': tokens.button.textColor,
'--theme-btn-border': tokens.button.borderColor,
'--theme-btn-hover-bg': tokens.button.hoverBackgroundColor,
'--theme-btn-hover-ink': tokens.button.hoverTextColor,
'--theme-btn-radius': tokens.button.borderRadius,
'--theme-avatar-radius': tokens.avatar.borderRadius,
'--theme-avatar-border': tokens.avatar.borderColor,
```

---

### 2.3. Contrato Completo de Estados Visuales (`ViewState` y los 8 Estados Transversales)

La máquina base del Smart Container sigue modelando explícitamente:
```typescript
export type ViewState = 'LOADING' | 'LOADED' | 'EMPTY' | 'QUOTA_LOCKED_403' | 'ERROR';
```
Adicionalmente, todo módulo del estudio (**Temas**, **Perfil**, **Redes sociales** y **Enlaces**) debe cubrir de forma explícita y no destructiva los **8 estados operativos** definidos por el producto:

| Estado | Disparador Técnico | Comportamiento Visual y Regla UX | Componentes Implicados |
| :--- | :--- | :--- | :--- |
| **1. `loading`** | Carga inicial (`viewState() === 'LOADING'`) o carga/guardado granular por módulo (`savingProfileDetails`, `uploadingAvatar`, `savingSocialLinks`, sincronización de `ThemeEngineService` / `LinkSourceCatalogService`). | Arranque global: `SkeletonLoaderComponent` respetando geometría de filas. Dentro de pestañas ya cargadas: skeleton local o spinner en el CTA activo (`aria-busy="true"`, bloqueo de doble envío) sin desmontar el formulario ni perder datos. | `SkeletonLoaderComponent`, `ButtonComponent` (`state="loading"`), `SpinnerComponent` |
| **2. `empty`** | Árbol vacío (`viewState() === 'EMPTY'`), catálogo de temas filtrado sin coincidencias o perfil con `0/8` redes sociales. | Panel limpio `--sl-color-surface-subtle` con título en sentence case, explicación breve de una línea y **CTA de recuperación inmediata** (*"Limpiar filtros"*, *"Añade tu primera red social"* con accesos sugeridos, o abrir compositor directamente en redes `0/8`). | `EmptyStateCardComponent` o estado vacío local dentro del módulo |
| **3. `error`** | Error de validación cliente (`https://`, nombre vacío, >5 MB) o fallo HTTP RFC 9457 (`400/404/409/422/5xx`). | **Validación:** borde peligro y texto vinculado por `aria-describedby` en el campo. **Error de servidor/red en mutación:** mostrar `ProblemDetailsBannerComponent` (inline dentro del editor o dismissible con `title`, `detail`, `code`, `traceId` y `Reintentar`) **preservando intacto el borrador no guardado** para que el usuario no pierda su edición. | `FieldShellComponent`, `ProblemDetailsBannerComponent` |
| **4. `offline`** | `navigator.onLine === false` o fallo de transporte HTTP (`status === 0`, `ERR_NETWORK_0` en `problem-details.model.ts`). | Aviso persistente de conectividad no destructivo (*"Sin conexión · tus cambios locales permanecen en pantalla"*), deshabilitación clara de mutaciones remotas (`Guardar`, `Aplicar`, `Subir avatar`) con opción `Reintentar`, manteniendo navegables los catálogos locales de respaldo (`FOUNDATIONAL_TEMPLATES`, `DEFAULT_CATALOG_LINK_SOURCES`). | Banner inline de conectividad / `ProblemDetailsBannerComponent` |
| **5. `unauthenticated`** | Acceso sin sesión a rutas Zona B o expiración irrecuperable de sesión (`401` tras fallo del único intento de refresh en `rfc9457ErrorInterceptor`). | `authSessionGuard` redirige a `/auth?returnUrl=…`. Si caduca el token en medio de una edición y el refresh falla, `expireSession()` limpia memoria y redirige a `/auth`. Las pruebas unitarias sin sesión (`!auth.isAuthenticated()`) mantienen modo local controlado en `WorkspaceFacadeService`. | `authSessionGuard`, `rfc9457ErrorInterceptor`, `AuthStateService` |
| **6. `forbidden`** | HTTP **`403` por autorización, propiedad anti-IDOR o moderación** (`status === 403` cuyo `problem.code` NO pertenece a `QUOTA_REASON_BY_CODE`, perfil `SUSPENDED` o acceso de rol insuficiente a `/admin`). | **Regla crítica:** nunca mostrar el modal comercial `QuotaUpgradeModalComponent` ante un `403` de permisos/moderación. Mostrar aviso explícito de acceso restringido o perfil suspendido (`HTTP 403` + detalle auditable) con retorno seguro al workspace permitido. | `adminRoleGuard`, `ProblemDetailsBannerComponent`, `WorkspaceFacadeService.recordProblem()` |
| **7. `plan limits`** | Cuota o prestación bloqueada por tier (`BASICO` vs `PRO` vs `ULTRA`: `PREMIUM_THEME_REQUIRED`, `PROFILE_LIMIT_REACHED`, `REMOVE_BRANDING_REQUIRED`, `MAX_CUSTOM_TEMPLATES` `0/1/5`) o tope técnico de capacidad (`MAX_SOCIAL_LINKS = 8`). | **Preventivo:** badges visibles (`Incluido en Básico`, `Plan Pro`, `X/8` redes). En Temas, `BASICO` **puede previsualizar efímeramente** un tema `PRO` sobre su stage antes de decidir, pero **aplicar/guardar** dispara `QuotaUpgradeModalComponent` (`#FFFBEB` / `#B45309`). En Redes `8/8`, bloquea nuevas incorporaciones con explicación inline sin confundir tope técnico (`8`) con upgrade pago. | `QuotaUpgradeModalComponent`, `BadgeComponent`, `BrandingControlCardComponent` |
| **8. `success`** | Confirmación tras `selectTemplate`, `updateProfileDetails`, subida/restauración WebP o `saveSocialLinks`. | Feedback breve y accesible (`role="status"`, `aria-live="polite"`, paleta `--sl-color-success-surface` `#ECFDF5` / `--sl-color-success` `#047857`) indicando qué se guardó (*"Tema aplicado"*, *"Perfil guardado"*, *"Redes sociales guardadas"*, *"Avatar WebP optimizado"*) y retornando el indicador de borrador de `Cambios sin guardar` a `Sincronizado`. | Banner/pill inline `role="status"` + reset de señal *dirty* |

---

### 2.4. Módulo 1 · Onboarding, Autenticación Argon2id y Reclamo de `@username` (Laura — 1.1a)

**Fuente en Stitch:** `screens/21496c3327af44ce9878b8aa73c3e401` y `screens/244e5f1b16ec48bb85b27af80016f235`.
- **Disposición:** Vista dividida 55/45 en escritorio (`max-width: 1200px` centrada). Columna izquierda: formulario de credenciales y reclamo de `@username`. Columna derecha: tarjeta de vista previa de `@valeria.arch` e indicador transaccional (`ms-identity` $\rightarrow$ `ms-plan` $\rightarrow$ `ms-profile`).
- **Reglas de Formulario:** Restricciones visibles junto al campo vía `aria-describedby` (RFC 5322, mínimo 14 caracteres para Argon2id con medidor de 4 segmentos, patrón `^[a-z0-9._-]{3,30}$` para `@username`).
- **Componentes Angular (`src/app/features/auth/`):** `RegisterFormComponent` (Dumb `OnPush`), `LoginFormComponent` (Dumb `OnPush`), `AuthPageContainerComponent` (Smart Container).

---

### 2.5. Módulo 5 · Catálogo de Temas (`THEMES` — Dirección Aprobada: T1 + 2 Columnas T2)

**Fuente en Stitch:** `screens/3dfcf7de346345449a0dd0d2f05327ac` (evolucionado a v4.2 HYBRID WARM LIGHT).

- **Problema corregido:** la antigua cuadrícula (`minmax(260px, 1fr)`) dentro de 3 columnas comprimidas forzaba 1 tarjeta vertical de `~360 px` por fila (con mini-teléfono duplicado de `176 px`), obligando un scroll largo e impidiendo probar temas `PRO` antes de actualizar el plan.
- **Disposición y Funcionamiento Aprobado:**
  1. **Layout 2 columnas útiles en `THEMES`:** oculta la 3.ª columna derecha (`StudioInspectorComponent`) cuando `activeTab() === 'THEMES'`, dedicando el espacio al **Catálogo de Temas (`1fr`, galería 2-up real)** junto a **`LiveDevicePreviewComponent` sticky** a la derecha.
  2. **Cabecera de filtros combinados y resumen activo:**
     - Indicador claro del **Tema activo actual** (y banner específico si está en curso una **vista previa efímera** de otro tema).
     - **Filtros por categoría** (`AppTabList`: `Todos los temas`, `Minimal`, `Dark`, `Creator`, `Professional`), **filtro por tono de color** (`Todos` / `Claros` / `Oscuros`) y **filtro por plan** (`Todos` / `Gratis en Básico` / `Plan Pro`), además de búsqueda rápida cuando crezca el catálogo.
  3. **Tarjetas compactas (`TemplateCardComponent`) sin visual redundante:**
     - Se **elimina el mini-teléfono interno de `176 px`**, reemplazándolo por una **muestra cromática y tipográfica compacta** (~`72–84 px`) que proyecta `--theme-bg`, `--theme-card-bg`, píldora de `--theme-btn-bg`/`variant` y etiqueta de fuente (`--theme-font`) usando los tokens BSON reales.
     - Identificación inequívoca del tema activo (borde Electric Indigo `#4F46E5`, tinte `--sl-color-primary-subtle`, pill `"Tema activo"`) y badge explícito de acceso (`Incluido en Básico` vs `Plan Pro`).
     - **Acción dual `Probar` y `Aplicar`:**
       - **`Probar`:** aplica tokens efímeramente sobre `LiveDevicePreviewComponent` mediante `previewCustomTokens()` **sin mutar el backend ni bloquear al usuario `BASICO`**, mostrando sobre el Stage qué tema está en prueba (*"Previsualizando Obsidian Neon (PRO) · Tu tema publicado sigue siendo Minimalist Clean"*) con botones `Aplicar tema` / `Restaurar activo`.
       - **`Aplicar` / `Activar con Pro`:** si está habilitado para su plan, persiste con `PATCH /profiles/{id}/template` y confirma `success`; si es premium en `BASICO`, abre `QuotaUpgradeModalComponent`.
  4. **Carga progresiva (`Mostrar más`):** muestra inicialmente bloques manejables (p. ej. 8 tarjetas por lote, compatible con los 8 temas fundacionales) y un botón `"Mostrar más (X de Y)"` cuando `ms-template` publique catálogos extensos, sin perder el scroll ni paginar de golpe fuera de filtros.
  5. **Sin controles duplicados:** en `THEMES` se suprime el bloque redundante de marca si ya se gestiona en `PROFILE -> Visibilidad y marca` (conservando el switch `#studio-hide-branding` del header global donde las pruebas E2E existentes lo operan).
- **Responsive y Accesibilidad:**
  - *Desktop (`>= 1024 px`):* galería 2 columnas + `LiveDevicePreviewComponent` sticky a la derecha.
  - *Tablet (`769–1023 px`):* galería 2-up arriba/izquierda; filtros en wrap limpio.
  - *Móvil (`<= 768 px`):* tarjetas apiladas o grid compacto (`minmax(150px, 1fr)` según ancho) + barra contextual sticky cuando hay vista previa efímera activa (*"Viendo: X · [Ver preview] [Aplicar]"*); botones $\ge 44\times 44\text{ px}$ con `aria-pressed` en filtros y `aria-label` descriptivo por tarjeta.
- **Reutilización y Cambios de Componentes (`src/app/features/themes/` & `shared/`):**
  - *Reutilizables sin reescritura base:* `TabListComponent`, `ChipComponent`, `BadgeComponent`, `ButtonComponent`, `LiveDevicePreviewComponent`, `QuotaUpgradeModalComponent`, `SkeletonLoaderComponent`, `EmptyStateCardComponent`, `ThemeEngineService`.
  - *Modificaciones requeridas (planificadas):* `DashboardHomeContainerComponent` (modo 2 columnas en `THEMES`, banner de preview efímero y limpieza al cambiar de pestaña), `TemplateSelectorComponent` (filtros color/plan + paginación `Mostrar más` + empty state con reset de filtros), `TemplateCardComponent` (muestra cromática/tipográfica compacta + `previewRequested` / `applyRequested` manteniendo compatibilidad accesible con showcase y tests).
  - *Nuevo componente potencial (Dumb `OnPush`, si la barra de filtros supera complejidad $\le 8$):* `ThemeFilterBarComponent`.

---

## 3. Estudio del Creador, Perfil, Redes Sociales y Fachada SSR

### 3.1. Módulo 2 · Selector Multi-Perfil 1:N (`ProfileSwitcherDropdownComponent`)
- Alojado dentro de `.sidebar__top` del sidebar izquierdo Obsidian (`244px`).
- Muestra avatar abreviado, `@username`, perfil activo y píldora de cuota Electric Lime (`1 / 1` o `N / M`). El popover `.switcher__popover` escapa el contenedor de la sidebar (`width: max(100%, 240px)`, tokens claros redeclarados y cierre accesible) para evitar recortes laterales.
- Acción **"Crear otro perfil"**: valida `maxProfiles` y transiciona a `QUOTA_LOCKED_403` si la cuenta `BASICO` alcanzó su límite.

---

### 3.2. Módulo de Configuración de Perfil (`PROFILE` — Dirección Aprobada: P1 + Avatar Compacto P3)

- **Ubicación y Topología:** Pestaña `PROFILE` del sidebar en **2 columnas útiles** `[Área de edición por sub-pestañas (1fr) | LiveDevicePreviewComponent sticky]`, ocultando `StudioInspectorComponent` derecho para **eliminar por completo la duplicación del formulario de identidad** entre columna central e inspector.
- **Organización en 3 Sub-pestañas (`<app-tab-list>`):**
  1. **`Identidad`** *(predeterminada)*:
     - **Cabecera compacta de avatar e identificador:** avatar de `72px` (`AvatarComponent`), pill `@username`, enlace público `symbiolink.io/:username` con botón **`Copiar`** (confirmación instantánea `"Enlace copiado"` en `role="status"`), badge de estado (`ACTIVE` / `PENDING` / `SUSPENDED`) y acciones compactas **`Cambiar foto`** / **`Restaurar por defecto`**. El selector pesado [`FileInputComponent`](file:///c:/Users/LAURA/Desktop/symbiolink/apps/symbiolink-web-client/src/app/shared/components/atoms/file-input/file-input.component.ts) (PNG/JPEG/WebP, máx. 5 MB, conversión WebP y deduplicación SHA-256 en `ms-media`) **se despliega bajo demanda** al pulsar `Cambiar foto`, ahorrando ~`160 px` de altura permanente.
     - **Formulario limpio:** `Nombre público` (`TextInputComponent`, máx. 80) + `Biografía breve` usando el átomo oficial [`TextareaComponent`](file:///c:/Users/LAURA/Desktop/symbiolink/apps/symbiolink-web-client/src/app/shared/components/atoms/textarea/textarea.component.ts) (máx. 300) con contador `.sl-tabular`.
     - **Control de borrador y guardado:** cálculo reactivo `isDirty()` frente al perfil persistido; barra `FormActionsComponent` mostrando estado *"Cambios sin guardar"* cuando aplique, botón **`Descartar`** y CTA primario **`Guardar perfil`**; al finalizar `PATCH /profiles/{id}/details`, notificación visible `success` (`"Perfil guardado"`).
  2. **`Redes sociales`** *(con contador dinámico en el tab, p. ej. `Redes sociales (3/8)`)*: aloja de forma dedicada el Módulo C (Sección 3.3) sin competir por scroll con avatar y biografía.
  3. **`Visibilidad y marca`**:
     - Centraliza el estado de publicación del perfil (`ACTIVE` / `SUSPENDED` + enlace `Abrir perfil SSR ↗`), el control de sello y marca de agua SymbioLink (`BrandingControlCardComponent` ligado a plan `PRO` sin duplicarlo dentro de `THEMES`) y el resumen rápido de cuota de perfiles (`usedProfiles / maxProfiles` + acceso a gestión de múltiples perfiles).
- **Responsive y Accesibilidad:**
  - *Desktop (`>= 1024 px`):* sub-pestañas + formulario estructurado a la izquierda y `LiveDevicePreviewComponent` reflejando en vivo los cambios de perfil a la derecha.
  - *Tablet (`769–1023 px`):* sub-pestañas y tarjetas apiladas a la izquierda/arriba; barra de acciones siempre alineada con `FormActionsComponent`.
  - *Móvil (`<= 768 px`):* barra de sub-pestañas táctil (`--sl-touch-target: 44 px`), cabecera de avatar centrada sobre los campos y acciones `Descartar` / `Guardar` con botones `100%` de ancho bajo `640 px`. Todos los avisos (`Copiado`, `Avatar WebP`, `Perfil guardado`, `Cambios sin guardar`) usan `aria-live="polite"`.
- **Reutilización y Cambios de Componentes:**
  - *Reutilizables:* `TabListComponent`, `PanelComponent`, `AvatarComponent`, `FileInputComponent`, `TextInputComponent`, `TextareaComponent`, `FormActionsComponent`, `BadgeComponent`, `ButtonComponent`, `BrandingControlCardComponent`, `LiveDevicePreviewComponent`.
  - *Modificaciones requeridas (planificadas):* `ProfileDetailsFormComponent` (incorporar avatar compacto colapsable, `@username` + botón Copiar, migrar textarea manual a `app-textarea`, añadir `isDirty`, `Descartar` y feedback `success`), `DashboardHomeContainerComponent` (sub-pestañas en `PROFILE`, layout 2 columnas sin inspector duplicado, mantener `#studio-hide-branding` compatible con contratos existentes), `WorkspaceFacadeService` (señal `profileNotice` para guardado de detalles y preservación de borrador ante `ERROR`/`offline`).
  - *Nuevo componente potencial (Dumb `OnPush`):* `ProfileVisibilityCardComponent` para agrupar estado SSR, URL canónica, marca SymbioLink y cuota de perfiles en la 3.ª sub-pestaña.

---

### 3.3. Módulo de Gestión de Redes Sociales (`Redes sociales` — Dirección Aprobada: S1 + Accesos Rápidos S2)

**Regla de Dominio Innegociable (ADR-018):** cada canal social almacenado posee un `id` único en `ms-profile` utilizado por `/go/:id` para redirección 302 y conteo unificado de clics (`targetType = 'SOCIAL'`). **Editar una URL existente DEBE preservar obligatoriamente su `item.id`** en memoria y en el `PUT /profiles/{id}/social-links` para no perder ni huérfanar métricas históricas ni analíticas acumuladas.

- **Disposición y Funcionamiento Aprobado:**
  1. **Redes conectadas primero:** al entrar a la sub-pestaña `Redes sociales`, lo primero que ve el usuario es el encabezado con capacidad (`X / 8`), indicador de estado (`Sincronizado` vs `Cambios sin guardar`) y botón primario **`+ Añadir red`** (deshabilitado con explicación cuando alcanza `8/8`), seguido inmediatamente de la **lista ordenada de redes ya conectadas**. *(Cuando el perfil aún tiene `0/8` redes, el estado vacío sugiere accesos rápidos o abre automáticamente el compositor de alta para reducir fricción inicial).*
  2. **Incorporación rápida bajo demanda (`+ Añadir red`):** al expandir el panel de incorporación (sin mantener abiertos `210 px` permanentes cuando el usuario solo quiere revisar o reordenar):
     - **Accesos rápidos populares** (fila compacta de plataformas frecuentes del catálogo: `Instagram`, `GitHub`, `LinkedIn`, `X (Twitter)`, `YouTube`, `WhatsApp`, `TikTok`, `Sitio Web`) para seleccionar en 1 clic.
     - **Botón / buscador al catálogo completo** (`LinkSourcePickerComponent`, filtrado en BD con `LinkSourceCatalogService`: todas las categorías `SOCIAL`, `PORTFOLIO`, `DEV`, `MUSIC`, `DESIGN`, `VIDEO`, `MESSAGING`, `OTHER`).
     - **Campo HTTPS único con placeholder contextual** + botón `Añadir a la lista` y mensaje explícito si ya existe esa plataforma o si la URL no inicia con `https://`.
  3. **Edición Inline de URLs (Preservando `item.id`):**
     - Cada fila muestra `[Icono fuente] [Plataforma] [URL truncada en 1 línea + title completo] [Clics · Top #1]` y acciones compactas (`↑`, `↓`, `Editar`, `Eliminar`).
     - Al pulsar **`Editar` (`✎`)** sobre una red agregada, **esa misma fila** reemplaza el texto estático de la URL por un `<app-text-input>` inline con botones `Confirmar` y `Cancelar`, validando `https://` y **conservando intactos `id`, `platform`, `sourceCode`, `iconKey`, `iconUrl` y `brandColor`** (si es una red recién añadida en borrador sin `id` de BD aún, conserva su `tempKey` interna en el `@for`).
  4. **Ordenamiento, eliminación y guardado explícito:**
     - Controles compactos con `aria-label` completo (`Mover arriba <Plataforma>`, `Mover abajo <Plataforma>`, `Editar URL de <Plataforma>`, `Eliminar <Plataforma>`) y trackeo por clave estable (`item.id ?? item._draftKey`) para no perder el foco del teclado al reordenar.
     - Indicador claro de borrador pendiente (`dirty`) con botón **`Descartar`** (restaura `socialLinks()` desde backend) y **`Guardar redes sociales`** (mantiene selector accesible para E2E), emitiendo banner `success` al completarse el `PUT`.
- **Responsive y Accesibilidad:**
  - *Desktop (`>= 1024 px`):* filas horizontales compactas en una sola línea visual sin wrap de 4–5 líneas; panel `+ Añadir red` desplegable arriba dentro de la columna amplia sin desbordamientos.
  - *Tablet (`769–1023 px`):* chips rápidos con wrap ordenado, compositor apilado limpio (`Plataforma + Buscador` sobre `URL + Confirmar`), Preview a la derecha.
  - *Móvil (`<= 768 px`):* cada fila en 2 líneas limpias (línea 1: icono + nombre + métricas; línea 2: URL con elipsis + botones táctiles `>= 44×44 px`). Al buscar en el catálogo completo (`Ver todas`), se recomienda hoja/diálogo limpio sin scroll encapsulado incómodo. Todos los inputs de búsqueda y URL mantienen etiquetas vinculadas (`#social-source-search`, `#social-url-input`).
- **Reutilización y Cambios de Componentes:**
  - *Reutilizables:* `PanelComponent`, `LinkSourcePickerComponent`, `SourceIconComponent`, `TextInputComponent`, `ButtonComponent`, `BadgeComponent`, `ChipComponent`, `FormActionsComponent`, `EmptyStateCardComponent`, `LinkSourceCatalogService`.
  - *Modificaciones requeridas (planificadas):* `SocialLinksEditorComponent` (lista-primero, edición inline preservando `item.id`, compositor colapsable bajo `+ Añadir red`, fila de accesos rápidos, acciones compactas, estado *dirty* + `Descartar`), `LinkSourcePickerComponent` (opción compacta/buscador en demanda manteniendo filtros accesibles), `WorkspaceFacadeService` (aviso `socialNotice` de éxito tras `saveSocialLinks` y conservación de borrador ante fallo).
  - *Nuevo componente potencial (Dumb `OnPush`, recomendado para presupuesto CSS y Clean Code $\le 20$ líneas):* `SocialLinkRowComponent` (fila presentacional con modo lectura + modo edición inline y controles compactos).

---

### 3.4. Editor de Enlaces Composite, Live Preview y Fachada SSR `/:username`
- **Módulo 3 · Editor de Enlaces (`LINKS`):** layout 2 columnas (`studio__grid--two-col`) con `LinkCreateFormComponent`, `LinkItemCardComponent` (CQS + drag & drop + programación PRO) y `LiveDevicePreviewComponent` sticky a la derecha (toggle móvil `<= 1024 px`).
- **Módulo 4 · Live Device Preview (`LiveDevicePreviewComponent`):** dividido desde PR #81 en `PreviewStageBarComponent` + `StageQuickBarComponent` + `LiveDevicePreviewComponent` (`< 4.00 kB` CSS), reflejando iconos sociales compactos bajo la biografía.
- **Módulo 8 (Zona A SSR) · Fachada Pública `/:username` (`PublicProfilePageContainerComponent`):** renderiza en servidor con OpenGraph y JSON-LD (`sameAs` con redes sociales guardadas), muestra iconos sociales táctiles (`44x44px`) en `PublicProfileHeaderComponent` (`/go/:id`), destaque sutil en el primer enlace (`row--featured`), botón discreto `Compartir`, bloques `CompositeBlockRendererComponent` y estado `SUSPENDED` con `SuspendedProfileNoticeComponent` + `noindex, nofollow`.
- **Navegación unificada (`/dashboard` y `/dashboard/stats`):** ambos comparten `DashboardNavbarComponent` Obsidian (`244 px`) con ruta activa marcada en Electric Lime.

---

## 4. Arquitectura de Directorios (`apps/symbiolink-web-client/src/app/`)

> Se distinguen explícitamente los artefactos **vigentes** de los componentes **propuestos para el plan de implementación v4.2** (pendientes de autorización antes de escribir código).

```text
src/app/
├── core/
│   ├── guards/                            # authSessionGuard, guestOnlyGuard, adminRoleGuard
│   ├── interceptors/                      # jwtAuthInterceptor, rfc9457ErrorInterceptor
│   ├── models/
│   │   ├── view-state.model.ts            # ViewState, QuotaLockContext, ProblemDetails
│   │   ├── studio.model.ts                # StudioSectionTab ('LINKS'|'BLOCKS'|'THEMES'|'DESIGN'|'PROFILE')
│   │   ├── theme-template.model.ts        # ThemeTokens, filtros, AVAILABILITY
│   │   ├── profile-api.model.ts           # ProfileDto, SocialLinkDto, LinkSourceDto (MAX 8)
│   │   └── bio-link.model.ts              # UserProfileSummary, BioLinkNode union
│   └── services/
│       ├── theme-engine.service.ts        # Catálogo 8 fundacionales + sync ms-template
│       ├── link-source-catalog.service.ts # Catálogo fuentes BD + fallback
│       └── workspace-facade.service.ts    # Estado reactivo Signals (plan, perfiles, temas, perfil, redes)
├── shared/components/
│   ├── atoms/                             # button (layout), link-button, avatar, badge, chip, tab-list,
│   │                                      # text-input, textarea, file-input, switch, select, source-icon, spinner...
│   ├── molecules/
│   │   ├── template-card/                 # A actualizar: muestra cromática compacta + Probar/Aplicar
│   │   ├── link-source-picker/            # Buscador/categorías de fuentes (a conectar en modo on-demand)
│   │   ├── public-link-row/               # Truncamiento compacto de 1 línea en canales sociales
│   │   └── panel/, page-header/, form-actions/, brand/...
│   └── view-states/                       # skeleton-loader, empty-state-card, quota-upgrade-modal, problem-details-banner
└── features/
    ├── dashboard/
    │   ├── components/
    │   │   ├── dashboard-navbar/          # Sidebar Obsidian v4.2 (244px, compartido con /dashboard/stats)
    │   │   ├── studio-inspector/          # Activo en BLOCKS/DESIGN (retirado de LINKS/THEMES/PROFILE)
    │   │   └── studio-design-panel/       # Editor visual Canva de tokens
    │   └── containers/
    │       └── dashboard-home-container/  # LINKS/THEMES/PROFILE 2-col [Editor | Preview]; BLOCKS/DESIGN 3-col
    ├── live-preview/components/
    │   ├── live-device-preview/           # Stage CSS < 4 kB + barra de iconos sociales bajo bio
    │   ├── preview-stage-bar/             # Cabecera Móvil/Desktop + Abrir perfil
    │   └── stage-quick-bar/               # Barra rápida de elemento en modo interactive
    ├── themes/components/
    │   ├── template-selector/             # 2-up, filtros color/plan, Mostrar más y preview efímero
    │   ├── branding-control-card/         # Switch marca PRO (PROFILE -> Visibilidad y marca)
    │   └── theme-filter-bar/              # Barra modular de búsqueda + filtros categoría/tono/plan
    ├── payments/components/
    │   └── mock-test-cards/               # Selector Dumb OnPush de tarjetas simuladas (< 4 kB CSS)
    └── profiles/components/
        ├── profile-switcher-dropdown/     # Selector multi-perfil 244px
        ├── profile-details-form/          # Sub-tab Identidad, app-textarea, isDirty/Descartar y avisos
        ├── social-links-editor/           # Lista primero, chips rápidos, edición inline
        └── social-link-row/               # Fila Dumb OnPush con edición inline manteniendo item.id
```

---

## 5. Matriz de Trazabilidad (Stitch $\rightarrow$ Implementación Vigente y Evolución v4.2)

| Área / Sub-tarea | Responsable / Hito | Pantallas Stitch / ADR | Componentes Clave | Estado |
| :--- | :--- | :--- | :--- | :---: |
| **1.1a Fundacional** | Laura (`Sprint 01`) | `0b33df8a…` · `21496c33…` · `3dfcf7de…` · `082fdb78…` | Tokens `styles.css`, 5 estados (`view-states/`), Auth (`RegisterForm`, `LoginForm`, `AuthPageContainer`), base de `TemplateSelector` | Implementado |
| **1.1b Estudio y SSR** | Sebastián (`Sprint 01–05`) | `6013a6d7…` · `246dcf02…` · `52b157eb…` · `6f1d2ca0…` · `244e5f1b…` + `ADR-018` | `DashboardNavbar`, `ProfileSwitcherDropdown`, `LinkItemCard`, `LiveDevicePreview` (+ `PreviewStageBar`, `StageQuickBar`), `PublicProfilePageContainer` | Implementado |
| **v4.2 Rediseño Dashboard y Cierre UX** | PR #81 + cierre v4.2 | `DESIGN.md` v4.2 + `ADR-018` | Tokens Warm Light, 8 temas + preview efímero, `LINKS` 2 columnas + copiar URL, `PROFILE` en sub-secciones + `isDirty`, `SocialLinkRowComponent` inline preservando `item.id`, iconos sociales en hero `/:username`, sidebar compartido en `/dashboard/stats` y `MockTestCardsComponent` (`0` warnings CSS) | Implementado |
