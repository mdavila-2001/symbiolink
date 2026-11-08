---
title: "Área: Estrategia Frontend - Angular SSR, CSR y SEO"
type: concept
status: permanent
tags:
  - frontend/angular
  - frontend/ssr
  - frontend/seo
aliases:
  - "Frontend Strategy"
  - "Angular Architecture"
date: 2026-10-16
updated: 2026-10-16
related:
  - "[[MOC-SymbioLink]]"
  - "[[ADR-006-Atomic-Design-Moleculas-y-Organismos-Web-Client]]"
  - "[[Catalogo-Componentes-Web-Client]]"
  - "[[01-frontend-angular-ssr-csr]]"
  - "[[Modulos-UI-Stitch-Angular]]"
---

# 🌐 Área: Estrategia Frontend - Angular SSR, CSR y SEO (SymbioLink)

El frontend de **SymbioLink** (`apps/web-client`) está desarrollado en **Angular 21+**, combinando Server-Side Rendering (SSR) e hidratación reactiva con Signals nativas y detección de cambios `OnPush`.

---

## 🎯 1. Aislamiento Estratégico: Zona A (SSR) vs Zona B (CSR)

### Zona A: Fachada Pública (`/:username`)
- **Objetivo Primario:** Indexabilidad máxima en buscadores (SEO), generación de tarjetas sociales OpenGraph (WhatsApp, Twitter/X, Facebook, LinkedIn) y tiempo de respuesta ultra-rápido (TTFB < 100 ms).
- **Tecnología:** Angular SSR (`@angular/ssr`) en Node.js.
- **Protocolo de Moderación:**
  - Si el perfil existe y está `ACTIVE`: responde con HTML completamente renderizado, metadatos `<meta property="og:title">`, `<meta property="og:image">` y Schema.org JSON-LD.
  - Si el perfil está `SUSPENDED` o no existe: el servidor SSR responde `HTTP 404 Not Found` o `HTTP 410 Gone`, e inyecta inmediatamente `<meta name="robots" content="noindex, nofollow">` para forzar su desindexación de los motores de búsqueda.

### Zona B: Panel Privado del Creador (`/dashboard/**`)
- **Objetivo Primario:** Interactividad fluida, gestión de enlaces en tiempo real y previsualización en vivo sin recargas de página.
- **Tecnología:** Angular CSR puro (Single Page Application).
- **Patrones:** Arquitectura Mediator con Smart Containers y Dumb Components presentacionales.

---

## 🔗 2. Redirección Intermedia `/go/:linkId` (302 Found)

> [!IMPORTANT]
> **Por qué HTTP 302 y NUNCA HTTP 301:**
> Si utilizáramos una redirección permanente `301 Moved Permanently`, los navegadores web cachearían el destino en el disco del usuario. En clics posteriores, el navegador saltaría directamente a la URL final sin pasar por el servidor, **perdiendo el 100% de las métricas de clics**.
>
> Al responder con `HTTP 302 Found` (redirección temporal):
> 1. Cada clic pasa obligatoriamente por el servidor en <15 ms.
> 2. Se emite el evento `LinkClickedIntegrationEvent` hacia RabbitMQ.
> 3. La analítica se registra con precisión absoluta, incluso si el visitante tiene extensiones de bloqueo de rastreo (AdBlockers) en su navegador.

---

## 🧱 3. Desacoplamiento Smart vs Dumb Components

- **Dumb Components (`components/`):**
  - Declarados con `changeDetection: ChangeDetectionStrategy.OnPush`.
  - Comunicación unidireccional estricta mediante `input()` y `output()` nativos de Angular.
  - Cero inyección de `HttpClient` o servicios HTTP.
  - 100% testeables y reutilizables en Storybook o Google Stitch.
  - Organizados por nivel atómico: moléculas en `shared/components/molecules/` y organismos en `features/<feature>/components/` (ver [[ADR-006-Atomic-Design-Moleculas-y-Organismos-Web-Client]]).
- **Smart Containers (`containers/`):**
  - Inyectan servicios de fachada (`ProfileFacadeService`, `AuthService`).
  - Gestionan el ciclo de vida, llamadas al API Gateway y disparan eventos de interfaz.

---

## 🔐 4. Sesión y HTTP (Tarea 2.2)

- **Estado de sesión:** `AuthStateService` con Signals; el access token vive en memoria y se espeja en `sessionStorage` **solo en navegador** (`isPlatformBrowser`). La Zona A (SSR) nunca lo toca.
- **Interceptores funcionales:** `jwtAuthInterceptor` (Bearer solo en rutas privadas) y `rfc9457ErrorInterceptor` (todo fallo HTTP es un `Rfc9457ProblemError`; un 401 renueva y reintenta una vez).
- **Guards:** `authSessionGuard` protege `/dashboard`; `guestOnlyGuard` protege `/auth`.
- **Quién llama a la API:** los Smart Containers, a través de la fachada; los Dumb Components siguen sin `HttpClient`. Detalle y motivos en [[ADR-012-web-client-Sesion-con-Signals-Interceptores-RFC-9457-y-Guard]].

---

## 🔗 Referencias Cruzadas
- [[MOC-SymbioLink]]
- [[01-frontend-angular-ssr-csr]]
- [[Modulos-UI-Stitch-Angular]]
- [[Catalogo-Componentes-Web-Client]]
- [[Catalogo-Contratos-Endpoints-REST]]
