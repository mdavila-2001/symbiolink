---
title: "Spec ms-media Fase 2: Procesamiento y deduplicación multimedia (US-06)"
type: spec
status: active
tags:
  - project/fase-2
  - service/ms-media
  - project/sprint-02
aliases:
  - "Spec ms-media"
  - "US-06"
date: 2026-11-09
updated: 2026-11-09
related:
  - "[[MOC-SymbioLink]]"
  - "[[Fase-2-Personalizacion-Perfil-y-Bloques]]"
  - "[[Sprint-02-fachada-publica-perfil-y-analitica]]"
  - "[[Product-Backlog]]"
  - "[[Especificacion-DDL-Bases-de-Datos]]"
  - "[[Catalogo-Contratos-Endpoints-REST]]"
  - "[[ADR-001-Perimetro-Docker-Zero-Trust-y-Storage-S3]]"
  - "[[03-python-django-clean]]"
---

# Spec ms-media Fase 2: Procesamiento y deduplicación multimedia (US-06)

> [!NOTE]
> US-06 (5 pts) está `ready` en el [[Product-Backlog]] y es candidata del [[Sprint-02-fachada-publica-perfil-y-analitica]], que aún no aprueba el Product Owner. Esta nota registra lo construido en la rama `ci/e2e-sprint-01-compose` y lo que falta.

## Alcance (de la regla 03 y del Blueprint, Oleada 3)
`POST /api/v1/media/upload`: inspección por magic number (primeros 2048 bytes), SHA-256 en bloques de 64 KB, deduplicación, conversión a WebP calidad 85 sin metadatos, subida a S3/MinIO y registro en `media_core.media_assets`. Patrones del blueprint: Facade (`ImageOptimizationFacade`) y Adapter de almacenamiento.

## Estado por hito
| Hito | Contenido | Estado |
| :--- | :--- | :---: |
| A | Ajustes por entorno, dependencias en UTF-8 y con `python-magic`, `pyproject` (mypy estricto), capas `domain`/`application`/`infrastructure`/`interfaces` | `done` |
| B | Dominio inmutable (`ContentHash`, `AllowedMimeType`, `AssetCategory`, `MediaAsset`, Special Case `MissingMediaAsset`), puertos, `read_payload`, `ImageOptimizationFacade`, `UploadImageUseCase` | `done` |
| C | Adaptadores `LibmagicMimeDetector` y `PillowWebpConverter` probados con imágenes reales | `done` |
| D | Modelos Django `managed = False` contra el DDL real y `MinioStorageAdapter` (boto3, presigned URL de 15 min) | pendiente |
| E | Capa `interfaces`: endpoint, identidad por `X-Account-Id`, errores RFC 9457 (415 y 413) | pendiente |
| F | Dockerfile, servicio en el Compose, ruta del gateway y E2E | pendiente |
| G | Quality Gates: SonarQube A, guardrails de infraestructura, writeback | pendiente |

**Evidencia de A a C (2026-11-09):** 44 tests en verde, cobertura 99 %, `mypy --strict` sin errores en 46 archivos, `manage.py check` limpio, ninguna función con más de 20 líneas o 3 parámetros, y una prueba de arquitectura que prohíbe frameworks y capas externas en `domain/` y `application/`.

## Decisiones tomadas en el código
- **Orden de validación:** primero tamaño (se corta al cruzar el límite mientras se lee), luego magic number, y solo después se decodifica con Pillow. Un tipo no listado nunca llega al decodificador.
- **Hash = SHA-256 de los bytes originales subidos**, calculado antes de convertir. Así dos subidas idénticas se reconocen sin reprocesar.
- **Deduplicación por cuenta**, no global: el puerto `find_by_hash(account_id, hash)` nunca devuelve el activo de otro tenant (anti-IDOR).
- **Clave de objeto determinista** `<account_id>/<hash>.webp`: reintentar tras un fallo de registro reescribe el mismo objeto.
- **Todo lo almacenado es WebP.** El alfa se conserva si existe (la muestra de la regla 03 convertía siempre a RGB y lo perdía).
- **Bomba de descompresión:** límite de 10 000 000 píxeles; el aviso de Pillow entre 1x y 2x se trata también como rechazo.

## ❓ Preguntas abiertas (bloquean los hitos D y E)
1. **DDL vs. regla de deduplicación.** `media_core.media_assets` tiene `UNIQUE (file_hash_sha256)` global, pero la regla 03 habla de deduplicar *dentro del catálogo del tenant*. Con el DDL actual, la misma imagen de dos cuentas es un conflicto de unicidad (o, peor, entrega el activo de otra cuenta). Propuesta: migración a `UNIQUE (account_id, file_hash_sha256)`. Decisión de arquitectura y del PO.
2. **`public_url NOT NULL` con bucket privado.** El [[ADR-001-Perimetro-Docker-Zero-Trust-y-Storage-S3]] deja el bucket `private` y exige URLs prefirmadas de 15 min, que caducan. ¿Qué se guarda en `public_url`?
3. **GIF.** El DDL (`ck_media_mime`) y `.env.example` (`ALLOWED_MIME_TYPES`) incluyen `image/gif`; la regla 03 y el blueprint solo permiten JPEG, PNG y WebP. El código sigue la regla.
4. **Contrato del upload.** El [[Catalogo-Contratos-Endpoints-REST]] solo define `POST /api/v1/media/upload` con `201` y `415`. Faltan los campos del multipart, cómo se indica la categoría (avatar o banner), el cuerpo de la respuesta y el código para archivos demasiado grandes (413). No se inventan: hay que definirlos antes del hito E.

---
[[MOC-SymbioLink]] · [[Fase-2-Personalizacion-Perfil-y-Bloques]] · [[Sprint-02-fachada-publica-perfil-y-analitica]]
