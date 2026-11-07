---
title: "ADR-001: Perímetro Docker Zero-Trust y Storage S3"
type: adr
status: accepted
tags:
  - infra/zero-trust
  - storage/s3
aliases:
  - "ADR-001"
date: 2026-10-20
updated: 2026-10-20
related:
  - "[[MOC-SymbioLink]]"
  - "[[Sprint-00-infraestructura-zero-trust-gateway]]"
  - "[[Fase-0-Infraestructura-Zero-Trust]]"
---

# ADR-001: Perímetro Docker Zero-Trust y Storage S3

> [!IMPORTANT]
> Solo `api-gateway` (3000) y `web-client` (4200) publican `ports:` al host. Todo lo demás usa `expose:` dentro de `internal-tier`.

## Decisión
- **Perfiles:** `docker compose up` arranca solo `rabbitmq` y `redis`. `api-gateway`, `web-client` y `ms-plan` viven bajo el perfil `apps` (ver [[ADR-009-ms-plan-Imagen-Docker-y-Servicios-en-Compose]] y [[ADR-010-Imagenes-de-Gateway-y-Web-Client-y-Perfil-Apps-Completo]]). MinIO vive bajo `offline` (alias `minio-offline`).
- **Puertos:** el SSR de Angular escucha en 4000 dentro del contenedor, por eso el mapeo es `4200:4000`.
- **Secretos:** cada variable sensible usa `${VAR:?mensaje}`. Compose solo autocarga `.env` desde `infra/docker/`, así que sin `--env-file .env` falla en voz alta en lugar de arrancar Redis sin contraseña.
- **Redis:** `redis:7.4-alpine` como fallback local; Layerbase se activa cambiando `REDIS_URL`.
- **Storage principal:** Neon Storage S3 (path-style y SigV4). MinIO queda como alternativa sin conexión con la misma interfaz `AWS_*`.
- **Lectura pública:** Neon solo ofrece `private` o `public_read` por bucket y no implementa `PutBucketPolicy`. Los avatares públicos requieren un segundo bucket o URLs prefirmadas; se decide en el Hito 2.
- **Verificación:** `infra/scripts/verify_s3_storage.py` (boto3, el mismo cliente de `ms-media`) con wrappers `.sh` y `.ps1`. Comprueba bucket, `PutObject`, URL prefirmada de 900 s y limpieza.

## Consecuencias
- Las apps que corren en el host no alcanzan Redis ni RabbitMQ por diseño; usan `REDIS_URL` en la nube o el perfil `apps`.
- **Imagen de MinIO:** `minio/minio` ya no es público en Docker Hub y quay.io responde 401. Se usa `cgr.dev/chainguard/minio` (MinIO real, usuario no root) fijada por digest, porque la etiqueta gratuita es solo `latest`. Revisar el digest al actualizar.
- **Paridad verificada:** `verify_s3_storage.py` pasa dentro de `internal-tier` con `AWS_ENDPOINT_URL_S3=http://minio:9000`, `AWS_REGION=us-east-1` y las credenciales raíz de MinIO.

## Navegación
[[MOC-SymbioLink]] · [[Fase-0-Infraestructura-Zero-Trust]] · [[Seguridad-Zero-Trust-y-Anti-IDOR]] · [[ADR-002-Topologia-AMQP-Declarativa-y-Usuarios-Dev]]
