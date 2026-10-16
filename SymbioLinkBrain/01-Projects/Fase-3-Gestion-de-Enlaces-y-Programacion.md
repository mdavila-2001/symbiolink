---
title: "Fase 3: Gestión de Enlaces, Reordenamiento y Programación Temporal"
type: project
status: active
tags:
  - project/fase-3
  - service/ms-profile
  - links/scheduling
aliases:
  - "Fase 3"
  - "Enlaces y Schedules"
date: 2026-10-16
updated: 2026-10-16
related:
  - "[[MOC-SymbioLink]]"
  - "[[Catalogo-Contratos-Endpoints-REST]]"
  - "[[Modulos-UI-Stitch-Angular]]"
---

# 🔗 Fase 3: Gestión de Enlaces, Reordenamiento y Programación Temporal

La **Fase 3** abarca el ciclo de vida completo de los enlaces individuales dentro de un perfil de SymbioLink.

---

## 🎯 Capacidades de Negocio

1. **Creación y Activación Explícita:**
   - Cumpliendo la prohibición de flag arguments de Clean Code, la activación y desactivación se modelan en endpoints explícitos:
     - `PATCH /api/v1/profiles/:id/links/:linkId/activate`
     - `PATCH /api/v1/profiles/:id/links/:linkId/deactivate`
2. **Reordenamiento Drag-and-Drop:**
   - `PUT /api/v1/profiles/:id/links/reorder`: Actualiza en batch el campo `sort_order` de los enlaces.
3. **Programación de Enlaces (Scheduled Links):**
   - `PATCH /api/v1/profiles/:id/links/:linkId/schedule`: Define ventana de visibilidad (`schedule_start` y `schedule_end`).
   - Característica protegida por derechos de suscripción (`scheduled_links`). Si el usuario no tiene plan PRO, se rechaza con `403 Forbidden`.

---

## 🔗 Referencias Cruzadas
- [[MOC-SymbioLink]]
- [[Catalogo-Contratos-Endpoints-REST]]
- [[Modulos-UI-Stitch-Angular]]
- [[Fase-4-Planes-y-Cuotas-Multi-Perfil]]
