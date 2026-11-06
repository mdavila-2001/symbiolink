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
date: 2026-11-06
updated: 2026-11-06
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
> Las vistas del Sprint 01 (auth, dashboard, fachada `/:username` y los 4 view-states) se construyen **solo con átomos, moléculas y organismos**. Ninguna plantilla usa ya clases globales `.sl-*` de componente ni estilos en línea salvo los enlazados a datos de tema.

## Contexto
Sobre los 17 átomos (`shared/components/atoms/`), las vistas seguían escritas con clases globales de `styles.css`, 121 `style=""` en línea, 9 cabeceras de panel copiadas, 18 chips, 5 `<a class="sl-btn">` y 3 `@switch` de ViewState idénticos. La fachada pública tenía además un conmutador de temas y "Abrir en estudio" que no pertenecen a un visitante.

## Decisión
1. **Ubicación:** todas las moléculas en `shared/components/molecules/<kebab>/`; organismos de dominio en `features/<feature>/components/<kebab>/`; containers en `features/<feature>/containers/<kebab>/`; view-states en `shared/components/view-states/`.
2. Un componente nuevo solo existe con **dos o más consumidores** o con una frontera de dominio clara (KISS/YAGNI).
3. Dumb: `OnPush`, `templateUrl`/`styleUrl`, sin inyección, outputs semánticos (`xRequested`), sin inputs booleanos de comportamiento (`isFirst/isLast` se aceptan: son hechos posicionales).
4. CSS solo de layout y tipografía con `var(--sl-*)` y `var(--theme-*)`; presupuesto de 4 kB por archivo; las moléculas nunca re-estilizan átomos.
5. **SSR-safe en Zona A:** las filas públicas son `<a href>` reales sin `preventDefault`; el 302 de `/go/:slug` (Fase 5) registra el clic. El espejo del dashboard es `inert` y `aria-hidden`.
6. La fachada pública **solo recibe `profile`**: sin conmutador de temas ni "Abrir en estudio"; el tema sale de `activeTemplateId`.
7. El dashboard elimina el KPI strip; `activeTab` conmuta contenido (enlaces / temas). Los formularios arrancan vacíos (sin credenciales demo).
8. El inspector de 5 estados se mantiene como chips seleccionables hasta que Mario conecte HTTP.
9. `styles.css` queda en tokens, resets, `.sl-tabular`, `.sl-visually-hidden` y `.sl-motion-item`; el spec `legacy-styles.spec.ts` lo fija con `LEGACY_STILL_ALLOWED = []`.

## Consecuencias
**Positivas**
- Una sola fuente de verdad por patrón (panel, cabecera, fila pública); showcase `/dev/ui` con una sección por componente.
- Caracterización de los 3 containers: las migraciones no cambian el DOM observable.

**Negativas / aceptadas**
- Las filas públicas navegan a `/go/:slug` aunque el endpoint aún no exista (Fase 5).
- La captura móvil del script corta el contenido a la derecha (artefacto de captura, no de la página).

## Diferido
Analíticas/KPI, pricing table, quota-usage-bar, file-dropzone/avatar-uploader, schedule-picker, drag & drop, editores de bloques, personalizador de tokens y containers de analytics/billing.
