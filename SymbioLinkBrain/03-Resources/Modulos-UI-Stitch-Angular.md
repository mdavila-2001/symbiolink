---
title: "Módulos de Interfaz UI/UX: Google Stitch y Arquitectura Angular"
type: spec
status: permanent
tags:
  - frontend/angular
  - design/stitch
  - ui-ux/components
aliases:
  - "UI Modules"
  - "Stitch Architecture Guide"
date: 2026-10-16
updated: 2026-10-16
related:
  - "[[MOC-SymbioLink]]"
  - "[[01-frontend-angular-ssr-csr]]"
  - "[[Estrategia-Frontend-Angular-SSR-CSR]]"
  - "[[ADR-006-Atomic-Design-Moleculas-y-Organismos-Web-Client]]"
  - "[[Catalogo-Componentes-Web-Client]]"
---

# 🎨 Módulos de Interfaz UI/UX: Google Stitch y Arquitectura Angular

Este documento desglosa los **8 módulos de interfaz** de SymbioLink diseñados para su maquetación con **Google Stitch** y su posterior implementación en **Angular 21+** mediante componentes desacoplados **Smart (Containers) y Dumb (Presentacionales OnPush)**.

---

## 🏛️ Las Dos Zonas de Aislamiento de Renderizado

```
                         SymbioLink Frontend (web-client)
                                       │
            ┌──────────────────────────┴──────────────────────────┐
            ▼                                                     ▼
     ZONA A: Fachada Pública                              ZONA B: Panel Privado
     Rutas: /:username                                    Rutas: /dashboard/**
     Motor: Angular SSR (Node server)                     Motor: Angular CSR Puro (SPA)
     Prioridad: SEO, OpenGraph, TTFB < 100ms              Prioridad: Interactividad, Signals, Modales
```

---

## 🧩 Catálogo de los 8 Módulos de Interfaz

### Módulo 1 · Onboarding y Autenticación
- **Zona:** B (Público de entrada / CSR).
- **Vistas:** Registro, Inicio de Sesión, Verificación de Correo.
- **Componentes Dumb:** Formulario de credenciales, medidor de fuerza de contraseña, banner de estado.
- **Smart Container:** `AuthContainerComponent` (Coordina la sesión JWT en el cuerpo de la respuesta —no en cookie— y la navegación; ver [[ADR-012-web-client-Sesion-con-Signals-Interceptores-RFC-9457-y-Guard]]).

### Módulo 2 · Selector y Gestión Multi-Perfil
- **Zona:** B (Dashboard).
- **Vistas:** Switcher de perfiles en el encabezado, modal para crear nuevo perfil (`CreateProfileModal`).
- **Lógica de Dominio:** Adquiere bloqueo pesimista y verifica la cuota del plan (`max_profiles`). Si se excede, abre el modal de Upgrade a PRO.

### Módulo 3 · Editor de Enlaces y Reordenamiento
- **Zona:** B (Dashboard).
- **Vistas:** Lista drag-and-drop de enlaces, selector de icono, programador de horario (`schedule_start` / `schedule_end`).
- **Componentes Dumb:** `LinkItemCardComponent`, `SchedulePickerComponent`, `ReorderHandleComponent`.

### Módulo 4 · Previsualizador en Tiempo Real (Live Device Preview)
- **Zona:** B (Dashboard).
- **Vistas:** Marco de teléfono móvil interactivo que renderiza el árbol de enlaces y estilos en vivo sin recargar la página.
- **Técnica:** Utiliza `toSignal()` reactivo conectado al estado local del editor.

### Módulo 5 · Catálogo y Selector de Temas
- **Zona:** B (Dashboard).
- **Vistas:** Grid filtrable por categoría (`MINIMAL`, `DARK`, `CREATOR`, `PROFESSIONAL`), insignia visual de templates "PREMIUM".
- **Comportamiento:** Si un usuario básico elige un template PRO, se lanza la advertencia de requerimiento de suscripción.

### Módulo 6 · Configuración de Perfil y Branding
- **Zona:** B (Dashboard).
- **Vistas:** Carga de avatar recortable (Crop WebP), biografía, enlaces a redes sociales y switch de "Ocultar Marca SymbioLink" (exclusivo PRO).

### Módulo 7 · Tablero de Analíticas y Rollups
- **Zona:** B (Dashboard).
- **Vistas:** Gráficos de series temporales de visitas y clics diarios, desglose por país y referer.
- **Rendimiento:** Consume las tablas precalculadas de rollup O(1) de `ms-analytics`.

### Módulo 8 · Fachada Pública de Enlaces (Página de Destino)
- **Zona:** A (Pública `/:username`).
- **Renderizado:** **Angular SSR estricto**.
- **SEO & Metadatos:** Inyecta `<title>`, `<meta property="og:title">`, `<meta property="og:image">` y Schema.org JSON-LD. Si el perfil está suspendido, emite `HTTP 404/410` con `noindex`.

---

## 🔗 Referencias Cruzadas
- [[MOC-SymbioLink]]
- [[01-frontend-angular-ssr-csr]]
- [[Estrategia-Frontend-Angular-SSR-CSR]]
- [[Catalogo-Templates-MongoDB-JsonSchema]]
