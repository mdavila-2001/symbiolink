---
title: "Catálogo de Templates y Validación $jsonSchema: MongoDB Atlas"
type: spec
status: permanent
tags:
  - database/mongodb
  - templates/design-tokens
  - architecture/nosql
aliases:
  - "Template Schema"
  - "Design Tokens BSON Specification"
date: 2026-10-16
updated: 2026-10-20
related:
  - "[[MOC-SymbioLink]]"
  - "[[Especificacion-DDL-Bases-de-Datos]]"
  - "[[Modulos-UI-Stitch-Angular]]"
---

# 🎨 Catálogo de Templates y Validación $jsonSchema (MongoDB Atlas)

El microservicio **MS Template** (`apps/ms-template`) gestiona la biblioteca polimórfica de temas visuales mediante MongoDB Atlas (`symbiolink_template_db`).

> [!TIP]
> Al renderizar perfiles en **Angular SSR**, una variable de color corrupta o mal formateada provocaría una excepción en tiempo de ejecución del servidor Node. Por ello, la validación estructural no se delega únicamente a Mongoose, sino que se blinda a nivel del motor de base de datos con `$jsonSchema`.

---

## 📐 Estructura de Design Tokens (BSON Object)

Cada documento en la colección `templates` define un árbol tipado de tokens visuales:

```json
{
  "_id": "dark-developer",
  "name": "Dark Developer Theme",
  "description": "Tema oscuro enfocado en programadores y desarrolladores",
  "category": "DARK",
  "isPremium": true,
  "active": true,
  "version": 1,
  "previewImageUrl": "https://assets.symbiolink.io/templates/dark-dev.webp",
  "tokens": {
    "global": {
      "fontFamily": "Fira Code, monospace",
      "backgroundColor": "#0B0F19",
      "textColor": "#F3F4F6",
      "accentColor": "#10B981"
    },
    "card": {
      "backgroundColor": "#111827",
      "textColor": "#F3F4F6",
      "borderWidth": "1px",
      "borderColor": "#1F2937",
      "borderRadius": "8px",
      "shadow": "0 4px 6px -1px rgba(0, 0, 0, 0.5)"
    },
    "button": {
      "variant": "SOLID",
      "backgroundColor": "#10B981",
      "textColor": "#0B0F19",
      "borderColor": "#10B981",
      "borderWidth": "1px",
      "borderRadius": "6px",
      "hoverBackgroundColor": "#059669",
      "hoverTextColor": "#FFFFFF",
      "hoverBorderColor": "#059669",
      "hoverScale": 1.03
    },
    "avatar": {
      "borderRadius": "12px",
      "borderWidth": "2px",
      "borderColor": "#10B981"
    },
    "animation": {
      "enabled": true,
      "type": "PULSE",
      "durationMs": 300
    },
    "backgroundMedia": null,
    "customCssVariables": {
      "--code-highlight": "#10B981",
      "--terminal-cursor": "#34D399"
    }
  },
  "createdAt": "2026-10-16T04:30:00Z",
  "updatedAt": "2026-10-16T04:30:00Z"
}
```

---

## 🗃️ Categorías Oficiales Soportadas

1. **`MINIMAL`:** Enfoque puro en legibilidad, blanco y negro, sin sombras estridentes.
2. **`DARK`:** Tonos oscuros, OLED-friendly, acentos neón o monocromáticos.
3. **`CREATOR`:** Diseños vibrantes para creadores de contenido, bordes redondeados y micro-animaciones.
4. **`PROFESSIONAL`:** Tipografías serif/sans clásicas, paletas corporativas y formalidad visual.

---

## ⏱️ Ciclo de Vida del Outbox (`template_outbox`)

1. **Transacciones Multi-Documento:** Ante cualquier mutación de template (`changePremiumPolicy` o `deactivate`), NestJS abre una sesión `ClientSession` en MongoDB Atlas.
2. **Escritura Atómica:** Se actualiza el documento en `templates` y se inserta el evento en `template_outbox` en la misma unidad de trabajo.
3. **Purga Autónoma (TTL Index):** Los eventos con `publishedAt` no nulo son eliminados automáticamente por el motor de MongoDB tras **7 días (604,800 s)**, garantizando que el disco no crezca indefinidamente.

### Índices de `template_outbox`

| Índice | Clave | Opciones | Uso |
| :--- | :--- | :--- | :--- |
| `idx_outbox_ttl_purge` | `{ publishedAt: 1 }` | `expireAfterSeconds: 604800` | Purga 7 días después de publicar. Solo expira valores BSON `Date`: el relay debe escribir `publishedAt` como `Date`, no como texto ISO. Los eventos sin publicar nunca se purgan. |
| `uk_outbox_event_id` | `{ eventId: 1 }` | `unique` | Idempotencia de publicación. |
| `idx_outbox_pending_relay` | `{ createdAt: 1 }` | `partialFilterExpression: { publishedAt: null }` | El relay debe consultar exactamente `find({ publishedAt: null }).sort({ createdAt: 1 })` para usarlo. |

## 🌱 Temas fundacionales (seed idempotente)

El script `06_symbiolink_template_mongo.js` inserta con `$setOnInsert` (no sobrescribe cambios posteriores) los 4 temas del sistema:

| `_id` | Categoría | Premium | Fondo / Texto / Acento | Fuente | Botón | Animación |
| :--- | :--- | :---: | :--- | :--- | :--- | :--- |
| `minimal` | `MINIMAL` | No | `#FFFFFF` / `#111827` / `#2563EB` | Inter | `SOLID` | `FADE` 200 ms |
| `dark` | `DARK` | No | `#0B0F19` / `#F3F4F6` / `#10B981` | Inter | `SOLID` | `FADE` 200 ms |
| `creator` | `CREATOR` | Sí | `#FDF2F8` / `#1F2937` / `#EC4899` | Poppins | `SOFT` | `BOUNCE` 350 ms |
| `professional` | `PROFESSIONAL` | Sí | `#F8FAFC` / `#0F172A` / `#1E3A8A` | Merriweather | `OUTLINE` | `NONE` |

> [!NOTE]
> El validador `$jsonSchema` exige hexadecimal (`#RRGGBB` o `#RRGGBBAA`) en **todos** los campos de color de `global`, `card`, `button` y `avatar`, no solo en `global`. El campo se llama `tokens` (no `themeTokens`). `collMod` actualiza el validador al re-ejecutar el script.

---

## 🔗 Referencias Cruzadas
- [[MOC-SymbioLink]]
- [[Especificacion-DDL-Bases-de-Datos]]
- [[Modulos-UI-Stitch-Angular]]
- [[04-node-nestjs-gateway-eda]]
