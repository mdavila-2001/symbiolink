---
name: stitch-angular-architect
description: Skill maestra de diseño UX/UI y arquitectura frontend para SymbioLink. Orquesta impeccable, frontend-design y Google Stitch en un flujo de 3 pasadas (Inteligencia de Diseño & Prompt Stitch, Estrategia SEO/Renderizado SSR/CSR, e Implementación Angular 21+ con Smart/Dumb Components y patrones GoF). Usar con /stitch-angular-architect o al diseñar y codificar vistas de SymbioLink.
---

# Stitch Angular Architect — Orquestador Maestro UX/UI & Frontend (SymbioLink)

Esta skill gobierna la conceptualización visual, el diseño de interacción, la optimización para motores de búsqueda (SEO) y la codificación de interfaces en **SymbioLink**. Combina el criterio de diseño y auditoría de **`impeccable`**, la dirección visual intencionada de **`frontend-design`** y la generación de layouts con **Google Stitch**, aplicando una estricta arquitectura en **Angular 21+ Standalone** y TypeScript.

---

## 1. LOS 8 MÓDULOS DE INTERFAZ DE SYMBIOLINK

Toda pantalla o componente diseñado debe pertenecer a uno de los 8 módulos del ecosistema:

| Módulo | Tipo de Zona | Ruta Principal | Objetivo de Interfaz |
| :--- | :--- | :--- | :--- |
| **M1: Bio-Link Público** | **Zona A (Pública)** | `/:username` | Fachada viral ultrarrápida, temas personalizados, SSR, microdatos y máxima accesibilidad móvil. |
| **M2: Dashboard Home** | **Zona B (Privada)** | `/dashboard` | Resumen de métricas rápidas, estado de la cuenta, accesos directos y advertencias de cuota. |
| **M3: Editor de Árbol de Enlaces** | **Zona B (Privada)** | `/dashboard/links` | Reordenamiento drag-and-drop, editor de bloques Composite, switches de programación y vista previa en vivo. |
| **M4: Personalizador de Temas** | **Zona B (Privada)** | `/dashboard/appearance` | Selector de temas, tipografías, fondos CSS/WebP, paletas de color y validación de planes PRO. |
| **M5: Biblioteca Multimedia** | **Zona B (Privada)** | `/dashboard/media` | Subida de avatares/banners, recorte visual, conversión WebP, deduplicación SHA-256 y cuotas S3. |
| **M6: Gestión de Planes y Cuotas** | **Zona B (Privada)** | `/dashboard/billing` | Comparador de planes (Free vs Pro vs Enterprise), barras de consumo de cuotas y checkout. |
| **M7: Analíticas Avanzadas** | **Zona B (Privada)** | `/dashboard/analytics` | Gráficos CQRS de rollup diario (clicks, visitas, referrers, geolocalización), filtros temporales y exportación. |
| **M8: Panel de Administración** | **Zona B (Privada)** | `/admin/**` | Auditoría de tenants, moderación de perfiles suspendidos, inspección de eventos y gestión global. |

---

## 2. FLUJO DE TRABAJO OBLIGATORIO EN 3 PASADAS

Cada vez que el usuario solicite diseñar, ajustar o codificar una vista o componente de SymbioLink, el agente ejecutará secuencialmente estas tres pasadas:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        FLUJO EN 3 PASADAS OBLIGATORIO                       │
└─────────────────────────────────────────────────────────────────────────────┘
                                       │
                                       ▼
 ┌───────────────────────────────────────────────────────────────────────────┐
 │ PASADA 1: INTELIGENCIA DE DISEÑO Y PROMPT PARA GOOGLE STITCH             │
 │ • Clasificación Zona A (Pública) vs Zona B (Privada)                      │
 │ • Reglas críticas de UX (WCAG AA, Touch 44px, WebP, CLS < 0.1)            │
 │ • Sistema de ThemeTokens Anti-AI-Slop (cero degradados morados genéricos) │
 │ • Prompt copiable para Google Stitch + Wireframe ASCII espacial           │
 └───────────────────────────────────────────────────────────────────────────┘
                                       │
                                       ▼
 ┌───────────────────────────────────────────────────────────────────────────┐
 │ PASADA 2: DICTAMEN DE VIABILIDAD SEO Y ESTRATEGIA DE RENDERIZADO          │
 │ • Zona A: Angular SSR (@angular/ssr), hidratación sin parpadeos,          │
 │   OpenGraph dinámico, JSON-LD ProfilePage y 404/410 en perfiles inactivos │
 │ • Zona B: CSR puro (Client-Side), JwtAuthGuard y noindex, nofollow       │
 └───────────────────────────────────────────────────────────────────────────┘
                                       │
                                       ▼
 ┌───────────────────────────────────────────────────────────────────────────┐
 │ PASADA 3: IMPLEMENTACIÓN ANGULAR (SMART & DUMB + PATRONES GoF)           │
 │ • Smart Containers (containers/*.container.ts): Mediator, Signals, 403 UI │
 │ • Dumb Components (components/*.component.ts): OnPush, input/output puro  │
 │ • Patrón Composite para bloques heterogéneos de contenido                 │
 │ • Pruebas F.I.R.S.T. (Given-When-Then, un concepto por test)             │
 └───────────────────────────────────────────────────────────────────────────┘
```

---

## PASADA 1: INTELIGENCIA DE DISEÑO Y PROMPT PARA GOOGLE STITCH

### 1.1. Clasificación de Zona
1. **Zona A: Fachada Pública (`/:username`)**
   - Audiencia: Visitantes externos en smartphones (85% tráfico móvil vía Instagram, TikTok, X, LinkedIn).
   - Prioridad: Carga instantánea (< 1.2s LCP), contraste visual implacable, cero fricción de scroll, feedback táctil inmediato.
2. **Zona B: Panel Privado (`/dashboard/**`, `/admin/**`)**
   - Audiencia: Creadores de contenido y administradores de empresa en desktop y tabletas.
   - Prioridad: Eficiencia operativa, densidad de información controlada, navegación predecible y prevención de errores destructivos.

### 1.2. Reglas Críticas de UX (complementar con `impeccable` para crítica y pulido)
- **Accesibilidad Visual:** Ratio de contraste mínimo WCAG AA (4.5:1 para texto estándar, 3:1 para texto grande >= 18px o controles gráficos).
- **Objetivos Táctiles Móviles:** Tamaño mínimo de interacción de **`44x44px`** con separación mínima entre elementos adyacentes de **8px**.
- **Estabilidad Visual (CLS < 0.1):** Imágenes y avatares con contenedor de `aspect-ratio` pre-reservado y placeholders de carga (`Skeleton Loader`).
- **Respeto a Preferencias del Usuario:** Respeto estricto a `@media (prefers-reduced-motion: reduce)` desactivando transiciones continuas o transformaciones de escala.
- **Máquina de 5 Estados de UI:** Toda pantalla o componente contenedor debe modelar explícitamente:
  `'LOADING' | 'LOADED' | 'EMPTY' | 'QUOTA_LOCKED_403' | 'ERROR'`

### 1.3. Sistema de Tokens (`ThemeTokens`) Anti-"AI Slop"
**PROHIBIDO:** Usar degradados morados genéricos (`#8B5CF6` a `#EC4899`), fondos SaaS idénticos grisáceos o componentes cliché sin identidad.
**OBLIGATORIO:** Construir la paleta con intención semántica específica:

```typescript
export interface ThemeTokens {
  readonly global: {
    readonly bgCanvas: string;        // Color de fondo estructural
    readonly textPrimary: string;      // Tipografía principal de alta legibilidad
    readonly textSecondary: string;    // Metadatos y etiquetas secundarias
    readonly fontPrimary: string;      // Fuente sans-serif moderna (Inter / Plus Jakarta Sans)
  };
  readonly card: {
    readonly bgSurface: string;       // Superficie de tarjetas de enlace o widgets
    readonly border: string;          // Borde sutil o token de contraste
    readonly shadow: string;          // Elevación limpia sin blur excesivo
    readonly radius: string;          // Radio controlado (ej. rounded-xl / 12px)
  };
  readonly button: {
    readonly bgAction: string;        // Botón principal de llamada a la acción
    readonly textAction: string;      // Contraste garantizado sobre bgAction
    readonly hoverTransform: string;  // Micro-interacción (scale-[1.02] active:scale-[0.98])
  };
  readonly avatar: {
    readonly size: string;            // w-24 h-24 o w-28 h-28
    readonly ringColor: string;       // Anillo exterior de enfoque visual
  };
  readonly animation: {
    readonly transitionDuration: string; // 150ms a 200ms
    readonly easing: string;             // cubic-bezier(0.16, 1, 0.3, 1)
  };
}
```

### 1.4. Generación de Prompt para Google Stitch
El agente debe redactar un bloque de prompt listo para ser ingresado en Google Stitch:

```text
[PROMPT GOOGLE STITCH - COPIAR Y PEGAR]
Rol: Senior Product Designer.
Diseña la pantalla para SymbioLink: "[Nombre del Módulo o Pantalla]".
Zona de aplicación: [Zona A: Fachada Pública / Zona B: Panel Privado].
Dispositivo objetivo: Mobile-first viewport 390x844px (responsive hasta desktop 1440px).

Tokens Visuales:
- Fondo: [bgCanvas]
- Superficie: [bgSurface con borde de 1px]
- Acento / CTA: [bgAction] con contraste accesible WCAG AA 4.5:1.
- Tipografía: Inter / Outfit, escala 12px / 14px / 16px / 20px / 28px.
- Evitar estética genérica de tarjetas flotantes con degradado morado.

Elementos requeridos:
1. [Cabecera / Avatar / Título]
2. [Lista de bloques / Tarjetas interactivas]
3. [Controles de estado: Skeleton, Vacío, Cuota Bloqueada 403, Error]
4. Botones táctiles mínimo 44x44px.
```

### 1.5. Wireframe ASCII Espacial
Todo diseño debe entregar el esquema visual de su distribución:

```text
+------------------------------------------------+
|  [SymbioLink Navbar]       [Workspace: Pro]    |
+------------------------------------------------+
|  [!] Cuota de enlaces: 12/15 enlaces usados   |
+------------------------------------------------+
|  +-- [Panel Izquierdo] --------+ +-- [Preview] +
|  | [ + Agregar Bloque ]        | | [Avatar]    |
|  |                             | | @juanperez  |
|  | [::] Link #1: Portfolio     | |             |
|  |      https://juan.dev       | | [Portfoli]  |
|  |                             | | [Twitter ]  |
|  | [::] Link #2: Newsletter    | | [Newslett]  |
|  |                             | |             |
|  | [🔒 Bloque PRO: Video Embed]| | [PRO Modal] |
|  +-----------------------------+ +-------------+
```

---

## PASADA 2: DICTAMEN DE VIABILIDAD SEO Y ESTRATEGIA DE RENDERIZADO

```
                                      ┌────────────────────────┐
                                      │  Clasificación de Ruta │
                                      └───────────┬────────────┘
                                                  │
                         ┌────────────────────────┴────────────────────────┐
                         ▼                                                 ▼
          ┌─────────────────────────────┐                   ┌─────────────────────────────┐
          │   Zona A: Fachada Pública   │                   │    Zona B: Panel Privado    │
          │         /:username          │                   │    /dashboard/**, /admin    │
          ├─────────────────────────────┤                   ├─────────────────────────────┤
          │ • Angular SSR (@angular/ssr)│                   │ • CSR Puro (Client-Side)    │
          │ • provideClientHydration()  │                   │ • Protegido con JwtAuthGuard│
          │ • OpenGraph Dinámico        │                   │ • <meta robots="noindex">   │
          │ • JSON-LD ProfilePage       │                   │ • Zero SSR Caching Leaks    │
          │ • HTTP 404/410 si SUSPENDED │                   │ • Dashboard interactivo SPA │
          └─────────────────────────────┘                   └─────────────────────────────┘
```

### 2.1. Zona A: Fachada Pública (`/:username`)
- **Motor de Renderizado:** **Angular SSR (`@angular/ssr`)** con `provideClientHydration(withEventReplay())` para hidratación instantánea sin parpadeos visuales (FOUC).
- **Inyección de Metadatos OpenGraph en el Servidor:**
  ```typescript
  // Inyección en el ciclo SSR del contenedor público
  this.titleService.setTitle(`${profile.displayTitle} (@${profile.username}) | SymbioLink`);
  this.metaService.addTags([
    { name: 'description', content: profile.bioSummary },
    { property: 'og:title', content: profile.displayTitle },
    { property: 'og:description', content: profile.bioSummary },
    { property: 'og:image', content: profile.avatarWebpUrl },
    { property: 'og:url', content: `https://symbiolink.io/${profile.username}` },
    { name: 'twitter:card', content: 'summary_large_image' },
  ]);
  ```
- **Inyección Estructurada JSON-LD (`schema.org`):**
  Inyectar en el DOM del servidor el script `<script type="application/ld+json">`:
  ```json
  {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    "mainEntity": {
      "@type": "Person",
      "name": "Juan Pérez",
      "alternateName": "juanperez",
      "description": "Tech Lead & Cloud Architect",
      "image": "https://media.symbiolink.io/avatars/juanperez.webp",
      "sameAs": ["https://github.com/juanperez", "https://x.com/juanperez"]
    }
  }
  ```
- **Control de Estados Inactivos:** Si el perfil consultado se encuentra en estado `PENDING` o `SUSPENDED`, el servidor SSR debe responder con código `HTTP 404` o `410 Gone` e inyectar `<meta name="robots" content="noindex, nofollow">` para no contaminar el índice de Google.

### 2.2. Zona B: Panel Privado (`/dashboard/**`, `/admin/**`)
- **Motor de Renderizado:** **CSR Puro (Client-Side Rendering)**. Deshabilitar SSR para evitar fugas de tokens JWT de usuario en proxies intermedios o CDN Edge caches.
- **Seguridad:** Blindado por `JwtAuthGuard` que verifica la firma y el `jti` en el Gateway.
- **Indexación:** Etiqueta obligatoria en la plantilla o vía Angular Meta:
  ```html
  <meta name="robots" content="noindex, nofollow" />
  ```

---

## PASADA 3: IMPLEMENTACIÓN EN ANGULAR (SMART & DUMB + PATRONES GoF)

### 3.1. Smart Components (`containers/*.container.ts`)
Los contenedores implementan el patrón **Mediator** / **Facade**, centralizan las Signals de estado y orquestan la presentación:

```typescript
// features/links-editor/containers/links-editor.container.ts
@Component({
  selector: 'app-links-editor-container',
  standalone: true,
  imports: [LinksListComponent, QuotaModalComponent, ErrorBannerComponent],
  template: `
    @switch (uiState()) {
      @case ('LOADING') { <app-skeleton-links /> }
      @case ('EMPTY') { <app-empty-state (createRequested)="openCreateModal()" /> }
      @case ('QUOTA_LOCKED_403') {
        <app-quota-modal 
          [violationReason]="quotaViolation()" 
          (upgradeRequested)="redirectToBilling()"
          (dismissed)="resetToLoadedState()" 
        />
      }
      @case ('LOADED') {
        <app-links-list 
          [blocks]="contentBlocks()" 
          (blockReordered)="handleReorder($event)"
          (blockDeleted)="handleDelete($event)" 
        />
      }
      @case ('ERROR') { <app-error-banner [message]="errorMessage()" /> }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LinksEditorContainerComponent implements OnInit {
  private readonly linkFacade = inject(LinkManagementFacade);
  private readonly router = inject(Router);

  readonly uiState = signal<'LOADING' | 'LOADED' | 'EMPTY' | 'QUOTA_LOCKED_403' | 'ERROR'>('LOADING');
  readonly contentBlocks = signal<readonly ContentBlock[]>([]);
  readonly quotaViolation = signal<QuotaRejectCode | null>(null);
  readonly errorMessage = signal<string | null>(null);

  async ngOnInit(): Promise<void> {
    try {
      const blocks = await this.linkFacade.loadBlocks();
      this.contentBlocks.set(blocks);
      this.uiState.set(blocks.length === 0 ? 'EMPTY' : 'LOADED');
    } catch (err: unknown) {
      this.handleHttpError(err);
    }
  }

  async handleReorder(event: BlockReorderEvent): Promise<void> {
    await this.linkFacade.reorder(event.blockId, event.newPosition);
    this.contentBlocks.set(await this.linkFacade.loadBlocks());
  }

  private handleHttpError(error: unknown): void {
    if (this.isQuota403Error(error)) {
      this.quotaViolation.set(error.code);
      this.uiState.set('QUOTA_LOCKED_403');
      return;
    }
    this.errorMessage.set('Error de conexión con el servicio.');
    this.uiState.set('ERROR');
  }

  private isQuota403Error(err: any): err is { status: 403; code: QuotaRejectCode } {
    return err?.status === 403 && typeof err?.code === 'string';
  }

  redirectToBilling(): void {
    this.router.navigate(['/dashboard/billing']);
  }

  resetToLoadedState(): void {
    this.uiState.set('LOADED');
  }
}
```

### 3.2. Dumb Components (`components/*.component.ts`)
Componentes puros de presentación con detección `OnPush`, sin inyección de servicios HTTP:

```typescript
// features/links-editor/components/link-card.component.ts
@Component({
  selector: 'app-link-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="flex items-center justify-between p-4 bg-white rounded-xl border border-slate-200">
      <div class="flex items-center space-x-3">
        <span class="cursor-grab text-slate-400 select-none" aria-hidden="true">:::</span>
        <div>
          <h4 class="font-medium text-slate-900">{{ block().title }}</h4>
          <p class="text-xs text-slate-500">{{ block().url }}</p>
        </div>
      </div>
      <button 
        type="button" 
        class="min-h-[44px] min-w-[44px] text-red-600 hover:bg-red-50 rounded-lg p-2"
        (click)="requestDelete()"
        aria-label="Eliminar enlace"
      >
        <app-trash-icon aria-hidden="true" />
      </button>
    </article>
  `,
})
export class LinkCardComponent {
  readonly block = input.required<LinkBlockItem>();
  readonly deleteRequested = output<BlockId>();

  requestDelete(): void {
    this.deleteRequested.emit(this.block().id);
  }
}
```

### 3.3. Patrón Composite para Bloques de Contenido Heterogéneos
El árbol de enlaces de SymbioLink soporta enlaces simples, tarjetas de contacto, imágenes promocionales y contenedores anidados:

```typescript
// shared/components/composite-block-renderer.component.ts
@Component({
  selector: 'app-composite-block-renderer',
  standalone: true,
  imports: [LinkCardComponent, ContactCardComponent, BannerBlockComponent],
  template: `
    @switch (block().type) {
      @case ('LINK') {
        <app-link-card [block]="$any(block())" (deleteRequested)="childDelete.emit($event)" />
      }
      @case ('CONTACT_CARD') {
        <app-contact-card [card]="$any(block())" (contactSaved)="childAction.emit($event)" />
      }
      @case ('PROMO_BANNER') {
        <app-banner-block [banner]="$any(block())" />
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompositeBlockRendererComponent {
  readonly block = input.required<ContentBlock>();
  readonly childDelete = output<BlockId>();
  readonly childAction = output<string>();
}
```

### 3.4. Pruebas F.I.R.S.T. (Given-When-Then)
Cada componente debe contar con pruebas unitarias rápidas y auto-validables probando un único concepto:

```typescript
// link-card.component.spec.ts
describe('LinkCardComponent (Dumb Component)', () => {
  let fixture: ComponentFixture<LinkCardComponent>;
  let component: LinkCardComponent;

  const mockBlock: LinkBlockItem = {
    id: 'blk_123' as BlockId,
    type: 'LINK',
    title: 'Mi Portfolio',
    url: 'https://juan.dev',
    isActive: true,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LinkCardComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(LinkCardComponent);
    component = fixture.componentInstance;
  });

  it('Given un bloque de enlace, When se renderiza, Then muestra el título y url correctamente', () => {
    // Given
    fixture.componentRef.setInput('block', mockBlock);
    
    // When
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    // Then
    expect(compiled.querySelector('h4')?.textContent).toContain('Mi Portfolio');
    expect(compiled.querySelector('p')?.textContent).toContain('https://juan.dev');
  });

  it('Given una interacción de usuario, When hace clic en eliminar, Then emite deleteRequested con el BlockId', () => {
    // Given
    fixture.componentRef.setInput('block', mockBlock);
    fixture.detectChanges();
    const deleteSpy = spyOn(component.deleteRequested, 'emit');

    // When
    const deleteBtn = fixture.nativeElement.querySelector('button');
    deleteBtn.click();

    // Then
    expect(deleteSpy).toHaveBeenCalledWith('blk_123' as BlockId);
  });
});
```

---

## 4. MATRIZ DE RECHAZOS HTTP 403 Y MODAL DE UPGRADE PRO

Cuando el Gateway retorne una infracción de cuota de negocio, el Smart Component debe interceptar el código RFC 9457 (`ProblemDetails`, sucesor de RFC 7807) y mostrar el modal correspondiente:

| Código de Error 403 | Disparador de Negocio | Mensaje en Modal de Upgrade | Acción CTA |
| :--- | :--- | :--- | :--- |
| `ERR_LINK_LIMIT_REACHED` | Superó el límite de enlaces del plan Free (máx 5). | "Has alcanzado el límite de 5 enlaces de tu plan Free. Desbloquea enlaces ilimitados con SymbioLink Pro." | `Ir a Planes (/billing)` |
| `ERR_PROFILE_LIMIT_REACHED` | Intento de crear un segundo perfil en la misma cuenta. | "Tu plan actual permite 1 solo perfil digital. Administra múltiples marcas o alias con el plan Pro." | `Ampliar a Multi-Perfil` |
| `ERR_TEMPLATE_SELECTION_REJECTED` | Selección de tema con estética premium o CSS avanzado. | "Esta plantilla personalizada incluye efectos visuales exclusivos para usuarios Pro." | `Desbloquear Plantilla` |
| `ERR_LINK_SCHEDULE_REJECTED` | Intento de programar fecha/hora de activación de enlace. | "La publicación programada y expiración de enlaces es una característica exclusiva Pro." | `Activar Programación` |
| `ERR_BRANDING_HIDE_REJECTED` | Intento de ocultar la marca de agua 'Powered by SymbioLink'. | "Elimina la insignia de SymbioLink para un perfil 100% de marca blanca." | `Ocultar Marca` |

---

## 5. INVOCACIÓN Y COMANDOS DE DESARROLLO

Para activar esta skill en cualquier interacción, utiliza:
- `/stitch-angular-architect`
- O solicita explícitamente: *"Diseña y codifica la pantalla [nombre] siguiendo stitch-angular-architect"*.

---

## SYMBIOLINK ARCHITECTURAL OVERRIDES (NON-NEGOTIABLE)

1. **Mandatory Frontend Stack:**
   - Angular 21+ 100% Standalone (`standalone: true`, `imports: [...]`), `NgModule` is strictly forbidden.
   - Native reactivity via Angular Signals (`signal`, `computed`, `effect`, `input.required()`, `output()`).
2. **Strict Component Separation:**
   - **Smart Containers (`containers/`):** Mediator pattern, HTTP injection, and comprehensive state machine handling: `LOADING | LOADED | EMPTY | QUOTA_LOCKED_403 | ERROR`.
   - **Dumb Presentation Components (`components/`):** `ChangeDetectionStrategy.OnPush`, immutable reactive inputs, semantic outputs without booleans, and ZERO HTTP or infrastructure injection.
3. **SEO Strategy & Hybrid Rendering:**
   - SSR (`@angular/ssr`) MANDATORY on public profile facade `/:username` with dynamic OpenGraph meta tags and JSON-LD structured data (`schema.org/ProfilePage`).
   - Pure CSR with `<meta name="robots" content="noindex, nofollow">` on `/dashboard/**` and `/admin/**`.
