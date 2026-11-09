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
| A | Ajustes por entorno, dependencias en UTF-8 y con `python-magic`, `pyproject` (mypy estricto), capas | `done` |
| B | Dominio inmutable, puertos, `read_payload`, `ImageOptimizationFacade`, `UploadImageUseCase` (con carrera de subidas concurrentes resuelta) | `done` |
| C | `LibmagicMimeDetector` y `PillowWebpConverter` (GIF animado, EXIF, alfa, bombas) probados con imágenes reales | `done` |
| D | Modelo Django `managed = False`, `DjangoMediaAssetRepository` y `S3ObjectStorage` (URL prefirmada de 15 min); migración del DDL (`profile_id`, `UNIQUE` por perfil) | `done` |
| E | Capa `interfaces`: `POST /api/v1/media/upload`, `X-Account-Id`, errores RFC 9457 (401, 413, 415, 422), `GET /health` | `done` |
| F | Dockerfile, servicio en el Compose, E2E con el stack | pendiente |
| G | Quality Gates: SonarQube A, writeback final | pendiente |

**Evidencia (2026-11-09):** 88 tests en verde (65 unitarios y 23 de integración contra un `postgres:16` real con el DDL oficial y el rol DML `media_app_user`), cobertura 99 %, `mypy --strict` sin errores en 65 archivos, `manage.py check` limpio, ninguna función con más de 20 líneas o 3 parámetros, prueba de arquitectura de capas. El DDL migrado se probó sobre una base con la tabla anterior (vacía), por segunda vez (idempotente) y con filas antiguas (falla en voz alta). **No se ejecutó contra Neon** (la sesión no tiene credenciales) **ni SonarQube.**

## Decisiones (de Marcelo, 2026-11-09)
1. **Varios perfiles por cuenta:** el activo pertenece a una cuenta y a un perfil. `UNIQUE (account_id, profile_id, file_hash_sha256)`: la misma imagen puede existir en distintos perfiles (y cuentas), pero una sola vez por perfil.
2. **Identificador `/usuario/proyecto`:** la ruta `/<account_id>/<profile_id>/<hash>.webp` es la clave del objeto y lo que se guarda en `public_url`. El bucket sigue privado; la URL prefirmada de 15 min se genera al leer.
3. **GIF permitido.** Se convierte a WebP conservando animación y duración de cada fotograma.
4. **Contrato del upload** definido en [[Catalogo-Contratos-Endpoints-REST]]: `file`, `category`, `profileId`; `201`/`200`, `401`, `413`, `415`, `422`.

## Decisiones tomadas en el código
- **Orden de validación:** tamaño (se corta al cruzar el límite) → magic number → decodificación con Pillow. Un tipo no listado nunca llega al decodificador.
- **Hash = SHA-256 de los bytes originales**, en bloques de 64 KB, antes de convertir.
- **Todo lo almacenado es WebP.** Se conserva el alfa (la muestra de la regla 03 lo perdía).
- **Límites anti-bomba:** 10 M de píxeles por imagen; en animaciones, 300 fotogramas y 50 M de píxeles sumados. Son valores míos: ajustables.
- **Subidas simultáneas de la misma imagen:** quien pierde la restricción única reutiliza el activo ganador en vez de fallar.
- **`created_at` lo fija el repositorio**: Django envía todas las columnas, así que el `DEFAULT` del DDL no se aplicaría.

## ❓ Pendiente
- **Neon real:** la migración `04_symbiolink_media_db.sql` está probada en Postgres local; falta aplicarla con `yarn --cwd infra/scripts db:apply` y `db:verify` con credenciales (quien las tenga). No toca datos: si hay filas antiguas sin perfil, aborta.
- **`profileId` sin verificar:** `ms-media` no valida con `ms-profile` que el perfil exista ni pertenezca a la cuenta; solo puede escribir en el propio espacio. Si se quiere esa garantía, haría falta una consulta o un evento.
- **Hito F:** el Dockerfile, el servicio en el Compose (con `expose`, sin publicar puertos) y las credenciales S3 (`AWS_ENDPOINT_URL_S3`, claves y bucket) o el perfil `minio-offline`.

---
[[MOC-SymbioLink]] · [[Fase-2-Personalizacion-Perfil-y-Bloques]] · [[Sprint-02-fachada-publica-perfil-y-analitica]]
