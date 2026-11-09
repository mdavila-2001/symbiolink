---
title: "Fase 2: Personalización de Perfil, Multimedia y Bloques Composite"
type: project
status: active
tags:
  - project/fase-2
  - service/ms-profile
  - service/ms-media
  - pattern/composite
aliases:
  - "Fase 2"
  - "Personalización y Bloques"
date: 2026-10-16
updated: 2026-10-16
related:
  - "[[MOC-SymbioLink]]"
  - "[[Catalogo-Contratos-Endpoints-REST]]"
  - "[[Modulos-UI-Stitch-Angular]]"
---

# 🎨 Fase 2: Personalización de Perfil, Multimedia y Bloques Composite

La **Fase 2** permite a los usuarios personalizar la apariencia visual de su perfil, subir avatares optimizados y estructurar bloques de contenido jerárquicos.

---

## 🎯 Componentes Clave

1. **Subida y Procesamiento de Imágenes (`ms-media`):**
   - Validación de tipos MIME mediante Magic Numbers (`python-magic`): JPEG, PNG, WebP y GIF (animado), rechazando extensiones falseadas.
   - Deduplicación con hash SHA-256 en `media_core.media_assets`, por cuenta y perfil (`/<cuenta>/<perfil>/<hash>.webp`).
   - Conversión a formato WebP moderno con Pillow y subida a MinIO S3 local.
2. **Árbol de Bloques de Contenido (`ms-profile`):**
   - Implementación del patrón **Composite GoF** en `profile_core.content_blocks`.
   - Soporte para enlaces simples, títulos de sección, grupos de redes sociales y reproductores multimedia.
3. **Selección de Template:**
   - Consulta al catálogo de templates en `ms-template`.
   - Validación de permisos: templates premium solo pueden seleccionarse si la cuenta cuenta con `premium_templates = true`.

---

## 🔗 Referencias Cruzadas
- [[MOC-SymbioLink]]
- [[Catalogo-Contratos-Endpoints-REST]]
- [[Catalogo-Templates-MongoDB-JsonSchema]]
- [[Modulos-UI-Stitch-Angular]]
