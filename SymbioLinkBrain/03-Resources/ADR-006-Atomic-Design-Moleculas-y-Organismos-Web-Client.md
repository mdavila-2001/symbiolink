---
title: "ADR-006: Atomic Design en web-client: moléculas y organismos"
type: adr
status: accepted
tags:
  - architecture/frontend
  - frontend/angular
  - design/atomic-design
aliases:
  - "ADR-006"
date: 2026-11-07
updated: 2026-11-07
related:
  - "[[MOC-SymbioLink]]"
  - "[[Catalogo-Componentes-Web-Client]]"
  - "[[Modulos-UI-Stitch-Angular]]"
  - "[[Estrategia-Frontend-Angular-SSR-CSR]]"
  - "[[Sprint-01-identidad-planes-diseno-componentes]]"
  - "[[01-frontend-angular-ssr-csr]]"
---

# ADR-006: Atomic Design en web-client: moléculas y organismos

> [!IMPORTANT]
> Las vistas del Sprint 01 (auth, dashboard, fachada `/:username` y los 4 view-states) se construyen **solo con átomos, moléculas y organismos**. Ninguna plantilla usa clases globales `.sl-*` de componente ni `style=""` en línea; solo quedan 4 enlaces a datos de tema (`[style]` con variables `--theme-*` o el índice de escalonado).

## Contexto
Sobre los 17 átomos (`shared/components/atoms/`), las 19 vistas del Sprint 01 seguían como archivos planos con plantilla en línea: 0 átomos usados, 121 `style=""`, 13 `[style]`, 52 clases globales legacy en `styles.css` y 13 bloques visuales repetidos entre componentes (cabecera de panel, fila de acciones, marca, cabecera de página, fila de enlace público, tarjeta de tema). La fachada pública mostraba además un conmutador de temas y "Abrir en estudio", que no le corresponden a un visitante. Un intento previo de migración se descartó para replanificar desde cero con estas decisiones.

## Decisión
1. **Ubicación:** moléculas en `shared/components/molecules/<kebab>/`; organismos de dominio en `features/<feature>/components/<kebab>/`; contenedores Smart en `features/<feature>/containers/<kebab>/`; view-states en `shared/components/view-states/<kebab>/` con barrel `index.ts`. Carpeta por componente con `.ts`, `.html`, `.css` y `.spec.ts`.
2. Una molécula nueva solo existe con **dos o más consumidores** o una frontera de dominio clara (KISS/YAGNI). Se descartaron `profile-identity`, `inset-box`/`stat-row`, `public-section-heading`, `reorder-handle`, la lista de navegación del estudio y el marco de teléfono: son CSS dentro del organismo.
3. **Dumb:** `OnPush`, `templateUrl`/`styleUrl`, sin inyección de servicios, salidas semánticas (`xRequested`, `xSelected`) y sin inputs booleanos de comportamiento (`isFirst`/`isLast` se aceptan: son hechos posicionales). `live-device-preview` recibe las variables de tema ya calculadas en lugar de inyectar el motor de temas.
4. **CSS:** solo layout y tipografía con `var(--sl-*)` (y `var(--theme-*)` en Zona A); presupuesto de 4 kB por archivo; las moléculas nunca re-estilizan átomos. Seis tokens nuevos: `--sl-brand-mark-size`, `--sl-list-row-height`, `--sl-public-row-height`, `--sl-preview-min-height`, `--sl-channel-min-width`, `--sl-strength-segment-height`.
5. **Zona A SSR-safe:** las filas públicas son `<a href>` reales sin `preventDefault`; el 302 de `/go/:slug` registrará el clic. El espejo del dashboard reutiliza la misma molécula dentro de un marco `inert` y `aria-hidden` con un resumen visualmente oculto.
6. **Fachada pública** recibe solo el perfil: sin conmutador de temas ni "Abrir en estudio"; el tema sale de `activeTemplateId`. Se eliminan el falso reproductor de audio y la telemetría simulada.
7. **Dashboard:** sin franja KPI; las pestañas son reales (`Enlaces` y `Temas` conmutan el contenido; `Perfiles` se retira porque el selector ya vive en el sidebar). Los formularios arrancan **vacíos**.
8. **Inspector de 5 estados** se conserva como la molécula temporal `view-state-inspector` (chips seleccionables) hasta que Mario conecte HTTP; se borra de un golpe. *Cumplido en la Tarea 2.2: ver [[ADR-012-web-client-Sesion-con-Signals-Interceptores-RFC-9457-y-Guard]].*
9. **Contraseña:** moléculas `password-field` (mostrar/ocultar con `aria-pressed`) y `password-strength-meter` (`role="meter"`, 4 segmentos) con el modelo puro `passwordStrengthLevel` y la política en `credentials-policy.model.ts`.
10. **`styles.css`** queda en tokens, resets, `.sl-tabular`, `.sl-visually-hidden` y `.sl-motion-item`; `legacy-styles.spec.ts` lo fija con `LEGACY_STILL_ALLOWED = []`.
11. **Showcase:** `/dev/ui` agrupa por nivel (Átomos, Moléculas, Organismos), con una sección por componente y una captura por sección (`tools/capture-atoms.mjs`); un spec compara las secciones del showcase con las del script.

## Consecuencias
**Positivas**
- Una sola fuente de verdad por patrón visual; las 3 rutas reales se recomponen con las mismas piezas.
- Specs de caracterización de los 3 contenedores fijaron el DOM observable antes de la migración.
- Los átomos ganaron una ranura `[slot=trailing]` en `text-input` y el input `ariaPressed` en `button`.

**Negativas / aceptadas**
- Las filas públicas apuntan a `/go/:slug` aunque el endpoint aún no exista (Fase 5).
- El `quota-upgrade-modal` es un panel en flujo, no un `<dialog>`: es una rama del `@switch` de estados de vista.
- El estado de foco forzado del showcase no atraviesa `password-field` hacia el `text-input` interno.
- La captura móvil del script corta el contenido a la derecha (artefacto de captura, no de la página); las capturas en frío del servidor de desarrollo pueden salir en blanco y se repiten.
- El escalonado de la entrada usa la propiedad `--sl-stagger-index` resuelta en CSS, no un `calc()` enlazado por plantilla.

## Diferido
Analíticas y KPI (ms-analytics), tabla de precios, barra de uso de cuota, subida de avatar, selector de horario, arrastrar y soltar para ordenar, editores de bloques, personalizador de tokens, y contenedores de analíticas y facturación.
