# SymbioLink — Design System & UI/UX Architecture (`DESIGN.md`)

**Proyecto:** SymbioLink — Enterprise Bio-Link & Digital Presence (`apps/symbiolink-web-client`)  
**Stitch Project ID:** `projects/17511111020017948289`  
**Sprint / Hito:** Sprint 01 · Hito 1 (Sub-tareas **1.1a Laura** y **1.1b Sebastián**)  
**Framework:** Angular 21+ (100% Standalone, Signals, `ChangeDetectionStrategy.OnPush`, SSR/CSR Híbrido)  
**Estándar Estético:** `design-taste-frontend` (tasteskill v2 — House Rules & App-Screen Rules)

---

## 1. Filosofía Estética y Gobernabilidad (`design-taste-frontend`)

El sistema visual de SymbioLink se divide estrictamente en **dos zonas de renderizado** y obedece las leyes anti-slop de `design-taste-frontend`:

| Zona | Rutas | Motor | Dirección `design-taste-frontend` | Reglas de la Casa Aplicadas |
| :--- | :--- | :--- | :--- | :--- |
| **Zona A (Fachada Pública)** | `/:username` | **Angular SSR** (`RenderMode.Server`) | **`quiet-instrument`** (*The quiet instrument*, seed `335689828`) | Columna única centrada (`480px–540px`), un solo `<h1>` claro en primera pantalla, titulares $\le 2$ líneas, **cero eyebrows**, **cero numeración 01/02/03**, **cero gradientes**, **cero sombras en reposo**, **cero glass/blur**, **cero monospace** fuera de `<code>`, separación por bloques de tono y ritmo vertical (`96px–140px`). |
| **Zona B (Estudio del Creador)** | `/auth/**`, `/dashboard/**` | **Angular CSR Puro** (`RenderMode.Client` + `noindex`) | **`accent-ladder` + `open-plane`** (*App Screen*, seed `6681399`) | Sidebar de `240px` sobre el plano base (`#F6F7F9`), tarjetas blancas (`#FFFFFF`) con borde tranquilo (`1px solid #DCE0E8`), acento cobalto (`#2546F0`) reservado a marcas pequeñas (3–10% del área), tintes pálidos (`#EEF2FF`) para filas activas y pistas de progreso, cifras con `font-variant-numeric: tabular-nums`. |

### 1.1. La Idea y el Dispositivo en Vivo (*Step 4 — Find the idea*)
- **Sentencia de Idea:**
  > En SymbioLink, **el árbol tipado de enlaces y tokens BSON (`$jsonSchema`) de un arquitecto o creador** se convierte en **un instrumento editorial silencioso en la fachada pública (`/:username`) y en un espejo móvil reactivo en tiempo real (`LiveDevicePreview`, 0 ms de latencia por Signals) dentro del estudio**.
- **One Live Thing (Dispositivo Interactivo):**
  - En **Zona B (`/dashboard`)**: El **Previsualizador Móvil en Vivo** (`LiveDevicePreviewComponent` con `data-ui`) refleja instantáneamente cualquier cambio de tema (`minimal`, `dark`, `creator`, `professional`), reordenamiento de nodos o edición de título sin recargar la página.
  - En **Zona A (`/:username`)**: El ** Conmutador de Tema en Vivo + Reproductor de Episodio Técnico** permite al visitante inspeccionar los recursos verificados (`/go/:linkId` con redirección HTTP 302) y reproducir el adelanto técnico con fallback nativo sin script.

---

## 2. Sub-tarea 1.1a (Laura) — Tokens de Diseño, Onboarding, Catálogo de Temas y 5 Estados

### 2.1. Tokens Globales del Estudio (Zona B — CSS Custom Properties en `src/styles.css`)

Extraídos del conjunto de pantallas Pure CSS de Stitch y armonizados con la escalera de acento (`accent-ladder`) de `design-taste-frontend`:

**Fuente única:** el bloque `:root` al inicio de `src/styles.css`. Este documento no repite los valores para que no se desactualicen; ante cualquier duda manda el CSS. Cada grupo se consume con `var(--sl-*)`; no se escriben `px`, `rem` ni `hex` sueltos en componentes. Si falta un valor, se agrega primero al `:root`.

| Grupo | Variables | Notas |
| :--- | :--- | :--- |
| Color | `--sl-color-*` | Superficies, tinta, bordes, escalera de acento (`accent-ladder`) y estados. Roles de la paleta Stitch (`DESIGN.md` de la raíz): `primary-strong` (hover del azul de marca), `secondary*` (botón tonal: contenedor `#dddfe9`, texto `on-secondary-fixed`, anillo `secondary`) y `tertiary*` (ámbar, reservado para el acento de Zona A). El foco de cada componente usa el color de su variante. Todo texto cumple WCAG AA (4.5:1) sobre su superficie; lo verifica `src/design-tokens.spec.ts`. |
| Tipografía | `--sl-font-*`, `--sl-text-xs` a `--sl-text-5xl`, `--sl-text-display`, `--sl-weight-*`, `--sl-leading-*`, `--sl-tracking-*` | Máximo 2 familias. Texto corrido en Zona A: `--sl-text-lg` (16px) o más. Piso para texto secundario: `--sl-text-sm` (13px). |
| Espaciado | `--sl-space-N` | Base de 4px: N = px / 4 (`--sl-space-4` = 16px; `--sl-space-1-5` = 6px). |
| Radios | `--sl-radius-xs` a `--sl-radius-xl`, `--sl-radius-pill` | |
| Controles | `--sl-control-xs` a `--sl-control-lg` (32 a 40px), `--sl-touch-target` (44px) | Objetivo táctil mínimo en móvil: `--sl-touch-target`. |
| Layout | `--sl-sidebar-width`, `--sl-aside-width`, `--sl-content-max-width`, `--sl-public-column-width` | Breakpoints fijos (no admiten variables): 1024px y 768px. |
| Movimiento | `--sl-duration-*`, `--sl-ease-*`, `--sl-stagger-step` | Con `prefers-reduced-motion` se desactivan la animación de entrada y las transiciones de botones y filas de enlace. |
| Opacidad | `--sl-opacity-disabled`, `--sl-opacity-muted` | |
| Tema de Zona A | `--theme-*` | Valores por defecto del tema `minimal`; `ThemeEngineService` los reemplaza con los tokens del catálogo (sección 2.2). |

> **Regla Anti-Slop sobre Monospace y Sombras:**  
> En cumplimiento con `design-taste-frontend`, no se utiliza fuente monospace en etiquetas, badges, contadores ni slugs visibles; los números y métricas emplean `font-variant-numeric: tabular-nums` sobre `--sl-font-sans`. Las tarjetas en reposo en Zona A no llevan `box-shadow` ni bordes de `1px` decorativos: se separan por cambio de tono (`backgroundColor`).

---

### 2.2. Los 4 Temas Fundacionales Compatibles con `$jsonSchema` (MongoDB Atlas → Zona A)

El script `06_symbiolink_template_mongo.js` valida que cada documento de la colección `templates` contenga colores hexadecimales estrictos (`^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{8})$`) en `tokens.global`, `tokens.card`, `tokens.button` y `tokens.avatar`.

En el cliente Angular (`ThemeEngineService`), el objeto `TemplateTokens` se proyecta como variables CSS `--theme-*` en el contenedor raíz del perfil público (`[data-theme-id]`):

| Tema (`_id`) | Nombre en Estudio (Stitch) | Categoría | Plan | Fondo (`global.backgroundColor`) | Texto (`global.textColor`) | Acento (`global.accentColor`) | Superficie Card (`card.backgroundColor`) | Botón (`button.variant` / Radio) | Animación |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- | :--- | :--- | :--- |
| **`minimal`** | Minimalist Clean *(Archival Porcelain)* | `MINIMAL` | Básico | `#FFFFFF` | `#111827` | `#2563EB` | `#F9FAFB` | `SOLID` · `#111827` · `8px` | `FADE` (200 ms) |
| **`dark`** | Dark Mode *(Carbon Slate Studio)* | `DARK` | Básico | `#0B0F19` | `#F3F4F6` | `#10B981` | `#111827` | `SOLID` · `#10B981` · `8px` | `FADE` (200 ms) |
| **`creator`** | Creator Vibrant *(Estudio Creador)* | `CREATOR` | **PRO** | `#FDF2F8` | `#1F2937` | `#EC4899` | `#FFFFFF` | `SOFT` · `#EC4899` · `9999px` | `BOUNCE` (350 ms) |
| **`professional`** | Professional Corporate *(Executive Slate)* | `PROFESSIONAL` | **PRO** | `#F8FAFC` | `#0F172A` | `#1E3A8A` | `#FFFFFF` | `OUTLINE` · `#1E3A8A` · `4px` | `NONE` (0 ms) |

#### Mapeo BSON `$jsonSchema` → Variables CSS de Zona A
```typescript
// Proyección determinista sin eval ni hojas dinámicas inseguras
'--theme-bg': tokens.global.backgroundColor,
'--theme-ink': tokens.global.textColor,
'--theme-accent': tokens.global.accentColor,
'--theme-font': tokens.global.fontFamily,
'--theme-card-bg': tokens.card.backgroundColor,
'--theme-card-ink': tokens.card.textColor,
'--theme-card-radius': tokens.card.borderRadius,
'--theme-btn-bg': tokens.button.backgroundColor,
'--theme-btn-ink': tokens.button.textColor,
'--theme-btn-hover-bg': tokens.button.hoverBackgroundColor,
'--theme-btn-hover-ink': tokens.button.hoverTextColor,
'--theme-btn-radius': tokens.button.borderRadius,
'--theme-avatar-radius': tokens.avatar.borderRadius,
'--theme-avatar-border': tokens.avatar.borderColor,
```

---

### 2.3. Los 5 Estados Visuales Obligatorios (`ViewState`)

Según la Regla 01 (`01-frontend-angular-ssr-csr.mdc`), todo Smart Container declara `readonly state = signal<ViewState>('LOADING')` y resuelve la vista con `@switch (state())`:

```typescript
export type ViewState = 'LOADING' | 'LOADED' | 'EMPTY' | 'QUOTA_LOCKED_403' | 'ERROR';
```

| Estado | Componente Dumb (`src/app/shared/components/view-states/`) | Diseño Visual (Stitch UI Library Part 1 & Part 3) | Inputs (`input.required`) / Outputs (`output`) |
| :--- | :--- | :--- | :--- |
| **`LOADING`** | `SkeletonLoaderComponent` (`<app-skeleton-loader>`) | Bloques de pulso suave (`#EEF0F4` $\leftrightarrow$ `#F9FAFB`) que replican la geometría exacta de las filas (`63px` de alto) sin spinners giratorios. | `rows = input<number>(3)`, `ariaLabel = input<string>('Cargando contenido')` |
| **`LOADED`** | *(Contenido del módulo activo)* | Renderiza la colección o vista principal con transiciones de entrada escalonadas (`60ms`). | Propios de cada módulo |
| **`EMPTY`** | `EmptyStateCardComponent` (`<app-empty-state-card>`) | Panel limpio sobre tono `--sl-color-surface-subtle`, titular en sentence case, explicación concisa de una línea y botón de acción primaria de `40px` de alto. | `title = input.required<string>()`, `description = input.required<string>()`, `actionLabel = input.required<string>()`, `actionTriggered = output<void>()` |
| **`QUOTA_LOCKED_403`** | `QuotaUpgradeModalComponent` (`<app-quota-upgrade-modal>`) | Aviso contextual ámbar (`#FFFBEB` / texto `#B45309`) explicando el límite alcanzado del Plan Básico (`max_profiles = 1`, `max_active_links = 5` o tema `isPremium = true`), comparativa de desbloqueo PRO (`$6.99/mes`) y botón de actualización. | `quotaContext = input.required<QuotaLockContext>()`, `upgradeRequested = output<PlanCode>()`, `dismissed = output<void>()` |
| **`ERROR`** | `ProblemDetailsBannerComponent` (`<app-problem-details-banner>`) | Banner estructurado RFC 9457 (`ProblemDetails`) en superficie `--sl-color-danger-surface` (`#FEF2F2`), mostrando `title`, `detail`, `status`, `code` y `traceId` auditable, con botón de reintento. | `problem = input.required<ProblemDetails>()`, `retryRequested = output<void>()` |

---

### 2.4. Módulo 1 · Onboarding, Autenticación Argon2id y Reclamo de `@username` (Laura — 1.1a)

**Fuente en Stitch:** `screens/21496c3327af44ce9878b8aa73c3e401` (*Módulo 1: Onboarding, Autenticación Argon2id y Reclamo de @username*) y `screens/244e5f1b16ec48bb85b27af80016f235` (*UI Component Library Part 2*).

- **Disposición:** Vista dividida 55/45 en escritorio (`max-width: 1200px` centrada). Columna izquierda: formulario de credenciales y reclamo de identificador `symbiolink.io/@username`. Columna derecha: tarjeta de vista previa instantánea del perfil de **Valeria Montes** (`@valeria.arch`) e indicador del flujo transaccional (`ms-identity` $\rightarrow$ `ms-plan` $\rightarrow$ `ms-profile`).
- **Reglas de Formulario (`design-taste-frontend`):**
  - Las restricciones del campo (RFC 5322 para correo, mínimo 14 caracteres de alta entropía para Argon2id, patrón `^[a-z0-9._-]{3,30}$` para `@username`) permanecen siempre visibles junto al campo y vinculadas mediante `aria-describedby`.
  - Medidor de entropía de 4 segmentos planos (`--sl-color-success` cuando cumple los 14 caracteres).
- **Componentes Angular (`src/app/features/auth/`):**
  1. `RegisterFormComponent` (Dumb `OnPush`):
     - `submitting = input<boolean>(false)`
     - `initialUsername = input<string>('')`
     - `registerSubmitted = output<RegisterCredentialsCommand>()`
     - `switchToLoginRequested = output<void>()`
  2. `LoginFormComponent` (Dumb `OnPush`):
     - `submitting = input<boolean>(false)`
     - `loginSubmitted = output<LoginCredentialsCommand>()`
     - `switchToRegisterRequested = output<void>()`
  3. `AuthPageContainerComponent` (Smart Container):
     - Gestiona `state = signal<ViewState>('LOADED')`, `authMode = signal<'REGISTER' | 'LOGIN'>('REGISTER')`, y orquesta la creación de cuenta y reclamo inicial de `@username`.

---

### 2.5. Módulo 5 · Catálogo y Personalizador de Temas `$jsonSchema` (Laura — 1.1a)

**Fuente en Stitch:** `screens/3dfcf7de346345449a0dd0d2f05327ac` (*Módulo 5: Personalizador de Temas ($jsonSchema) y Biblioteca Multimedia WebP*).

- **Disposición:**
  - Filtro de categorías en pestañas limpias (`TODOS`, `MINIMAL`, `DARK`, `CREATOR`, `PROFESSIONAL`) sin badges en mayúsculas diminutas.
  - Grid de los 4 temas fundacionales (`minimal`, `dark`, `creator`, `professional`). Cada tarjeta muestra una miniatura real de la fachada renderizada con sus tokens BSON, paleta de 3 muestras hexadecimales (`backgroundColor`, `textColor`, `accentColor`), tipografía declarada y estado de suscripción (`Incluido en Básico` vs `Requiere Plan Pro`).
  - Si una cuenta con plan `BASICO` selecciona un tema con `isPremium: true` (`creator` o `professional`), el contenedor transiciona a `QUOTA_LOCKED_403` o despliega `QuotaUpgradeModalComponent` sin aplicar mutación ilegal.
- **Componentes Angular (`src/app/features/themes/`):**
  1. `TemplateSelectorComponent` (Dumb `OnPush`):
     - `templates = input.required<readonly ThemeTemplate[]>()`
     - `activeTemplateId = input.required<TemplateId>()`
     - `activeCategory = input.required<TemplateCategoryFilter>()`
     - `currentPlan = input.required<PlanCode>()`
     - `categorySelected = output<TemplateCategoryFilter>()`
     - `templateSelected = output<ThemeTemplate>()`
  2. `ThemeCatalogContainerComponent` (Smart Container):
     - Conecta con `ThemeEngineService` y coordina el cambio de tema en tiempo real sobre el `LiveDevicePreviewComponent`.

---

## 3. Sub-tarea 1.1b (Sebastián) — Selector Multi-Perfil, Editor Composite, Live Preview y Fachada SSR `/:username`

### 3.1. Módulo 2 · Selector Multi-Perfil 1:N y Resumen de Derechos (Sebastián — 1.1b)

**Fuente en Stitch:** `screens/6013a6d7320c40b8bef1104dc440cf75` (*Módulo 2: Selector Multi-Perfil 1:N y Resumen Operativo*).

- **Disposición:**
  - En la cabecera del sidebar (`open-plane`) y en la vista de perfiles: `ProfileSwitcherDropdownComponent` que muestra el perfil activo (`Valeria Montes · @valeria.arch`), su estado de publicación (`SSR 200 OK`) y la cuota utilizada (`1 / 1 perfiles en Plan Básico`).
  - Acción **"Crear segundo perfil o marca"**: verifica la cuota local/remota (`max_profiles`). En el Plan Básico (`1/1`), dispara la transición semántica a `QUOTA_LOCKED_403` explicando el bloqueo pesimista de `ms-profile` y ofreciendo el paso a Plan Pro (`hasta 5 perfiles independientes`).
- **Componentes Angular (`src/app/features/profiles/`):**
  1. `ProfileSwitcherDropdownComponent` (Dumb `OnPush`):
     - `profiles = input.required<readonly UserProfileSummary[]>()`
     - `activeProfile = input.required<UserProfileSummary>()`
     - `quota = input.required<AccountQuotaSummary>()`
     - `profileSelected = output<ProfileId>()`
     - `createProfileRequested = output<void>()`

---

### 3.2. Módulo 3 · Editor de Enlaces y Árbol Composite (Sebastián — 1.1b)

**Fuente en Stitch:** `screens/246dcf02885d494da226c939f5c91151` (*Módulos 3 y 4: Editor de Árbol Composite y Live Device Preview*).

- **Disposición:**
  - Barra rápida de inserción atómica (`AddLinkBar`) para añadir un nuevo nodo (`LINK`, `SECTION`, `SOCIAL_GROUP`, `MEDIA_EMBED`) validando título, URL `https://` y cuota (`max_active_links = 5`).
  - Lista ordenada de nodos del bio-link (`LinkItemCardComponent`). Cada fila (`min-height: 63px`) expone controles explícitos CQS (subir/bajar posición, activar/pausar, programar ventana horaria `scheduleStart` / `scheduleEnd`, eliminar) **sin pasar flags booleanos ambiguos**.
  - Los enlaces excedentes tras un downgrade de plan se muestran con insignia sentence-case `"Inactivo por límite de cuota"`.
- **Componentes Angular (`src/app/features/link-editor/`):**
  1. `LinkItemCardComponent` (Dumb `OnPush`):
     - `node = input.required<BioLinkNode>()`
     - `isFirst = input<boolean>(false)`
     - `isLast = input<boolean>(false)`
     - `moveUpRequested = output<LinkId>()`
     - `moveDownRequested = output<LinkId>()`
     - `activationRequested = output<LinkId>()`
     - `deactivationRequested = output<LinkId>()`
     - `deleteRequested = output<LinkId>()`
  2. `LinkCreateFormComponent` (Dumb `OnPush`):
     - `remainingLinksQuota = input.required<number>()`
     - `linkCreated = output<CreateLinkCommand>()`
     - `quotaExceededAttempt = output<void>()`

---

### 3.3. Módulo 4 · Previsualizador Móvil en Tiempo Real (`LiveDevicePreviewComponent`) (Sebastián — 1.1b)

**Fuente en Stitch:** `screens/246dcf02885d494da226c939f5c91151` y `screens/3dfcf7de346345449a0dd0d2f05327ac`.

- **Disposición:**
  - Columna derecha fija (`sticky`) en el estudio del creador (`360px × 720px`), marcada en su raíz con el atributo `data-ui` (convención oficial de `design-taste-frontend` para fragmentos de interfaz reales dentro de una vista).
  - Consume mediante Signals (`input.required()`) el perfil activo, la lista de nodos en vivo y los tokens del tema seleccionado (`ThemeTemplate`), reutilizando exactamente los mismos componentes presentacionales de la Zona A.
- **Componente Angular (`src/app/features/live-preview/`):**
  1. `LiveDevicePreviewComponent` (Dumb `OnPush`):
     - `profile = input.required<PublicProfileReadModel>()`
     - `nodes = input.required<readonly BioLinkNode[]>()`
     - `theme = input.required<ThemeTemplate>()`
     - `openPublicRouteRequested = output<string>()`

---

### 3.4. Módulo 8 (Zona A SSR) · Fachada Pública `/:username` y Protocolo `410 Gone` (Sebastián — 1.1b)

**Fuente en Stitch:** `screens/52b157eb1cab4a809eff980a25b92406` (*Módulo 8 Zona A SSR — Fachada Pública de Enlaces `/:username`*), `screens/0b33df8a02724e3fb9c35faf1e3b1932` (*Galería de los 4 Temas Fundacionales y Estado Suspendido NoIndex*) y `screens/6f1d2ca044a34217a8435279191d22d8` (*UI Component Library Part 1*).

- **Adaptación Estricta a `design-taste-frontend` (`quiet-instrument`):**
  1. **Un único `<h1>` en primera pantalla:** El nombre público del perfil (`Valeria Montes`) es el único `<h1>`, acompañado de su biografía en un `<p>` a `17px` (`line-height: 1.55`) en tinta primaria completa.
  2. **Cero ornamentos prohibidos:** Se eliminan los badges tipo pill `"SSR 200 OK"`, los prefijos numerados `01 / 02`, las etiquetas en mayúsculas espaciadas y las fuentes monospace en los slugs `/go/:linkId`.
  3. **Jerarquía por Tono y Escala:** Las filas de enlaces (`PublicLinkButtonComponent`, altura mínima táctil `52px`) se separan mediante un paso de tono (`--theme-card-bg` sobre `--theme-bg`) y espaciado de `12px`, sin sombras en reposo ni bordes decorativos de `1px`.
  4. **Nodos Polimórficos Composite (`CompositeBlockRendererComponent`):**
     - `SECTION`: Encabezado `<h2>` de sección con margen superior generoso (`48px`) que agrupa temáticamente los enlaces.
     - `LINK`: Enlace verificable apuntando a `/go/:linkId` (redirección temporal HTTP 302 para telemetría O(1)), mostrando título, subtítulo contextual y disponibilidad horaria en sentence case (`"Disponible el 24 oct, 18:00"`).
     - `MEDIA_EMBED`: Reproductor compacto de episodio técnico con control interactivo accesible por teclado (`aria-label`).
     - `SOCIAL_GROUP`: Fila de botones táctiles de `44px × 44px` con nombres accesibles.
  5. **SEO Híbrido y Protocolo de Moderación (`410 Gone`):**
     - Cuando el perfil está `ACTIVE`: inyecta `<title>`, `og:title`, `og:description`, `og:image`, `og:url` y bloque `<script type="application/ld+json">` con Schema.org `ProfilePage` y `Person`.
     - Cuando el perfil está `SUSPENDED` (`@spam-account`): renderiza la vista de moderación *"Este perfil digital ya no se encuentra disponible"* e inyecta `<meta name="robots" content="noindex, nofollow">`.
- **Componentes Angular (`src/app/features/public-profile/`):**
  1. `PublicProfileHeaderComponent` (Dumb `OnPush`)
  2. `PublicLinkButtonComponent` (Dumb `OnPush`)
  3. `CompositeBlockRendererComponent` (Dumb `OnPush`)
  4. `SuspendedProfileNoticeComponent` (Dumb `OnPush`)
  5. `PublicProfilePageContainerComponent` (Smart Container SSR)

---

## 4. Arquitectura de Directorios en `apps/symbiolink-web-client/src/app/`

```text
src/app/
├── core/
│   ├── models/
│   │   ├── view-state.model.ts            # ViewState union & ProblemDetails RFC 9457
│   │   ├── theme-template.model.ts        # BSON $jsonSchema TemplateTokens & 4 foundational themes
│   │   └── bio-link.model.ts              # UserProfile, BioLinkNode discriminated union, Quota models
│   └── services/
│       ├── theme-engine.service.ts        # Proyección de tokens $jsonSchema y catálogo fundacional
│       └── workspace-facade.service.ts    # Estado reactivo con Signals para perfiles, enlaces y cuotas
├── shared/
│   └── components/
│       └── view-states/
│           ├── skeleton-loader.component.ts
│           ├── empty-state-card.component.ts
│           ├── quota-upgrade-modal.component.ts
│           └── problem-details-banner.component.ts
├── features/
│   ├── auth/
│   │   ├── components/
│   │   │   ├── register-form.component.ts
│   │   │   └── login-form.component.ts
│   │   └── containers/
│   │       └── auth-page.container.component.ts
│   ├── dashboard/
│   │   ├── components/
│   │   │   └── dashboard-navbar.component.ts
│   │   └── containers/
│   │       └── dashboard-home.container.component.ts
│   ├── profiles/
│   │   └── components/
│   │       └── profile-switcher-dropdown.component.ts
│   ├── link-editor/
│   │   └── components/
│   │       ├── link-item-card.component.ts
│   │       └── link-create-form.component.ts
│   ├── live-preview/
│   │   └── components/
│   │       └── live-device-preview.component.ts
│   ├── themes/
│   │   └── components/
│   │       └── template-selector.component.ts
│   └── public-profile/
│       ├── components/
│       │   ├── public-profile-header.component.ts
│       │   ├── public-link-button.component.ts
│       │   ├── composite-block-renderer.component.ts
│       │   └── suspended-profile-notice.component.ts
│       └── containers/
│           └── public-profile-page.container.component.ts
├── app.routes.ts
└── app.routes.server.ts
```

---

## 5. Matriz de Trazabilidad (Stitch $\rightarrow$ Sprint 01 $\rightarrow$ Componentes Angular)

| Sub-tarea | Responsable | Pantalla Stitch (ID) | Componentes Entregados | Estado |
| :--- | :--- | :--- | :--- | :---: |
| **1.1a** | **Laura** | `0b33df8a02724e3fb9c35faf1e3b1932` · `21496c3327af44ce9878b8aa73c3e401` · `3dfcf7de346345449a0dd0d2f05327ac` · `082fdb78578342c3846bd0bba385a347` | Tokens CSS (`styles.css`), 4 temas `$jsonSchema` (`theme-template.model.ts`, `theme-engine.service.ts`), 5 estados (`SkeletonLoaderComponent`, `EmptyStateCardComponent`, `QuotaUpgradeModalComponent`, `ProblemDetailsBannerComponent`), Módulo 1 (`RegisterFormComponent`, `LoginFormComponent`, `AuthPageContainerComponent`) y Módulo 5 (`TemplateSelectorComponent`). | Especificado e Implementado |
| **1.1b** | **Sebastián** | `6013a6d7320c40b8bef1104dc440cf75` · `246dcf02885d494da226c939f5c91151` · `52b157eb1cab4a809eff980a25b92406` · `6f1d2ca044a34217a8435279191d22d8` · `244e5f1b16ec48bb85b27af80016f235` | Módulo 2 (`ProfileSwitcherDropdownComponent`, `DashboardNavbarComponent`), Módulo 3 (`LinkItemCardComponent`, `LinkCreateFormComponent`), Módulo 4 (`LiveDevicePreviewComponent`, `DashboardHomeContainerComponent`) y Módulo 8 Zona A SSR (`PublicProfileHeaderComponent`, `PublicLinkButtonComponent`, `CompositeBlockRendererComponent`, `SuspendedProfileNoticeComponent`, `PublicProfilePageContainerComponent`). | Especificado e Implementado |
