---
title: "Identidad Visual: Logotipo e Iconografía Simbionte (Estética Venom 90s)"
type: spec
status: active
tags:
  - design/branding
  - frontend/angular
  - design/logo
  - design/tokens
aliases:
  - "Logo Simbionte"
  - "Venom 90s Brand Identity"
date: 2026-11-08
updated: 2026-11-08
related:
  - "[[MOC-SymbioLink]]"
  - "[[Modulos-UI-Stitch-Angular]]"
  - "[[Catalogo-Componentes-Web-Client]]"
  - "[[Estrategia-Frontend-Angular-SSR-CSR]]"
---

# 🧬 Identidad Visual: Logotipo e Iconografía Simbionte (Venom 90s)

## 1. Concepto y Metáfora Visual (Evolución V2 - 100% ADN Venom 90s)

**SymbioLink** es una plataforma descentralizada de presencia digital y agregación/acortamiento de enlaces. La identidad visual se fundamenta en la fusión visceral entre el **simbionte Venom de Marvel (era Todd McFarlane / Mark Bagley / Serie Animada 1994)** y la **arquitectura de hipervínculos**:

1. **Los Ojos Blancos Dentados (Firma Inconfundible de Venom):**
   - Dos enormes ojos blancos dentados, orgánicos y rasgados (`#FFFFFF`) con brillo perimetral cian eléctrico (`#00E5FF`).
   - Son el rasgo anatómico más reconocible de Venom a cualquier escala (incluyendo favicons de 16x16px), transmitiendo una inteligencia alienígena imponente y vigilante.

2. **El Doble Eslabón de Cadena Simbiótico (The Interlocking Bio-Links):**
   - En el núcleo central, dos eslabones masivos de cadena física se entrelazan tridimensionalmente (rotados a -28° y +28°).
   - Están forjados de masa muscular simbiótica negra obsidiana (`#04060B`) con uniones filamentosas vivas, sellando la metáfora del acortador/agregador de enlaces con la agresividad del simbionte.

3. **Zarcillos Lashing y Nodos Satélite (La Mente Colmena):**
   - 6 zarcillos fluidos que se desprenden lashing de los hombros, costados y base de la criatura.
   - Cada zarcillo ancla directamente en un nodo de enlace satélite (`#00E5FF`, `#0052FF`), representando cómo la identidad central proyecta, controla y alimenta múltiples URLs externas.

4. **Entintado Cel-Shading 90s:**
   - Contraste absoluto entre negro obsidiana, azul cobalto eléctrico (`#0052FF`) y reflejos especulares de luz de luna cian (`#00E5FF`, `#38BDF8`).

---

## 2. Paleta Cromática Oficial

| Token / Color | Hex | Función Visual |
| :--- | :---: | :--- |
| **Obsidian Void** | `#060913` / `#020408` | Masa corporal del simbionte, fondos de alta profundidad y silueta. |
| **Electric Venom Blue** | `#0052FF` | Resplandor perimetral principal, entintado de bordes y conectores. |
| **Neon Cyan Plasma** | `#00F0FF` | Resplandor especular, venas de energía activa y pupila del núcleo. |
| **Comic Highlight Light** | `#38BDF8` | Cel-shading secundario y micro-tendrilos satélite. |
| **Specular Glint** | `#FFFFFF` | Destello central de enfoque y puntos de luz en nodos. |

---

## 3. Matriz de Entregables y Activos

| Activo | Ruta | Formato | Propósito |
| :--- | :--- | :---: | :--- |
| **Icono Principal** | `apps/symbiolink-web-client/public/assets/logo-icon.svg` | SVG (512x512) | Icono vectorial escalable de alta definición para avatares, splash y UI. |
| **Logotipo Completo** | `apps/symbiolink-web-client/public/assets/logo.svg` | SVG (320x64) | Emblema + Wordmark tipográfico "SymbioLink · SYMBIOTIC LINK HIVE". |
| **Favicon Vectorial** | `apps/symbiolink-web-client/public/favicon.svg` | SVG (64x64) | Favicon moderno para navegadores basados en Chromium/Firefox/WebKit. |
| **Favicon Multi-Resolución** | `apps/symbiolink-web-client/public/favicon.ico` | ICO (16 a 256px) | Compatibilidad universal con navegadores clásicos y motores de búsqueda. |

---

## 4. Integración en Componentes

- **`apps/symbiolink-web-client/src/index.html`:**
  ```html
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
  <link rel="alternate icon" type="image/x-icon" href="/favicon.ico" />
  ```
- **`BrandComponent` (`app-brand`):**
  Acepta `[showLogo]="true"` para renderizar el icono simbiótico en lugar de la inicial estática de texto, integrado en el sidebar del Dashboard (`DashboardNavbarComponent`) y en la cabecera de autenticación (`AuthPageContainerComponent`).

---

## 🔗 Conexiones y MOCs
- [[MOC-SymbioLink]]
- [[Modulos-UI-Stitch-Angular]]
- [[Catalogo-Componentes-Web-Client]]
- [[Estrategia-Frontend-Angular-SSR-CSR]]

