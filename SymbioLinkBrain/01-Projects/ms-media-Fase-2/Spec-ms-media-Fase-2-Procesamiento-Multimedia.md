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
| F | Dockerfile (con `libmagic1` y `gunicorn`), servicio `ms-media` en el Compose, ruta `MS_MEDIA_URL` del gateway, MinIO y creación del bucket en el override E2E; probado por el gateway contra MinIO | `done` |
| G | Quality Gates: SonarQube A, writeback final | pendiente |

**Evidencia unitaria e integración (2026-11-09):** 88 tests en verde (65 unitarios y 23 de integración contra un `postgres:16` real con el DDL oficial y el rol DML `media_app_user`), cobertura 99 %, `mypy --strict` sin errores en 65 archivos, `manage.py check` limpio, ninguna función con más de 20 líneas o 3 parámetros, prueba de arquitectura de capas. El DDL migrado se probó sobre una base con la tabla anterior (vacía), por segunda vez (idempotente) y con filas antiguas (falla en voz alta). **No se ejecutó contra Neon** (la sesión no tiene credenciales) **ni SonarQube.**

**Prueba local con MinIO (2026-11-09):** el almacenamiento real es **Neon Storage**; la imagen no sabe de cuál se trata, solo lee `AWS_ENDPOINT_URL_S3` y las claves del entorno. En local el override E2E apunta ese endpoint a MinIO y un contenedor de un solo uso crea el bucket `symbiolink-media`. Con el stack completo en Docker (registro y login reales, JWT) se subió por el gateway: PNG nuevo `201` con ruta `/<cuenta>/<perfil>/<hash>.webp`; misma imagen y perfil `200` deduplicada; misma imagen en otro perfil `201` con activo propio; GIF animado `201` guardado como WebP animado; PNG con transparencia como banner; script renombrado `.png` `415`; `profileId` o `category` inválidos `422`; sin token `401`; `X-Account-Id` falsificado ignorado. En MinIO quedaron 4 objetos, todos `image/webp` con firma RIFF/WEBP, 1 animado; la descarga con la URL prefirmada dio `200` y el acceso anónimo `403` (bucket privado). La base tiene las mismas 4 filas. El E2E del Sprint 01 sigue 10/10 tras el cambio del gateway.

## Hallazgos de la prueba real
- **Defecto del gateway (corregido):** el proxy eliminaba `content-length` de la petición, así que el cuerpo salía `chunked` y Django (gunicorn) no parseaba el multipart: toda subida válida daba `422 "file is required"`. Ahora reenvía el `content-length` del cliente (salvo que el cliente use `chunked`) y sigue sin copiarlo en la respuesta. Los tests unitarios de `ms-media` no podían verlo: solo apareció al pasar por el gateway real.
- **Límite conocido del `413`:** `ms-media` responde el `413 problem+json` sin leer el cuerpo, y gunicorn corta la conexión; con archivos de varios MiB el cliente puede recibir un corte (`EPIPE`) antes de leer el `413`, también al hablar directo con `ms-media`. No es determinista. Mitigación recomendada: validar el tamaño en el web client antes de subir. Un límite de cuerpo en el gateway queda como mejora.
- **URL prefirmada en local:** apunta a `http://minio:9000`, accesible solo dentro de la red de Docker; con Neon Storage el endpoint es público y la URL funciona desde el navegador.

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
- **Neon Storage real:** `apps/symbiolink-ms-media/.env` con `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION` y el bucket `symbiolink-media` (ya verificado con `verify-s3-storage` en el Sprint 00). Solo se probó contra MinIO.
- **Hito G:** SonarQube. El E2E con la subida de imágenes ya está en `infra/scripts/verify-sprint-02-e2e.mjs` (14 pasos reales, 2026-11-10) y corre en el workflow `e2e-sprint-01`.

---
[[MOC-SymbioLink]] · [[Fase-2-Personalizacion-Perfil-y-Bloques]] · [[Sprint-02-fachada-publica-perfil-y-analitica]]
