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

## 1. Concepto y Metáfora Visual

**SymbioLink** es una plataforma descentralizada de presencia digital y agregación/acortamiento de enlaces. La identidad visual se fundamenta en la metáfora de la **mente colmena simbionte** (inspirada en la icónica estética de *Venom* de los cómics y serie animada de Marvel de los años 90):

1. **Núcleo Central (El Huésped / Identidad del Usuario):**
   - Un nodo central orgánico y afilado con un "ojo" o pupila cibernética de energía luminiscente (`#00F0FF` / `#FFFFFF`).
   - Representa la identidad soberana del usuario, el epicentro del que emanan todos sus canales digitales.

2. **Enlaces Simbióticos Entrelazados (The S-Link Body):**
   - Filamentos y masa muscular fluida que se entrelazan formando un eslabón de cadena viviente y el trazo dinámico de la letra **"S"** (SymbioLink).
   - Cel-shading clásico de cómic de los 90: contraste absoluto entre el negro obsidiana profundo (`#060913`) y el brillo perimetral azul eléctrico y cian (`#0052FF`, `#00D2FF`, `#38BDF8`).

3. **Nodos Satélite de la Mente Colmena (Multi-Links):**
   - 4 nodos satélite conectados mediante zarcillos de datos biomecánicos hacia el núcleo.
   - Representan los múltiples enlaces, perfiles y bloques de contenido gobernados bajo la misma entidad.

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
