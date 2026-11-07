---
title: "ADR-010: Imágenes del Gateway y del Web Client y perfil apps completo"
type: adr
status: accepted
tags:
  - architecture/docker
  - service/api-gateway
  - service/web-client
  - security/zero-trust
aliases:
  - "ADR-010"
date: 2026-11-07
updated: 2026-11-07
related:
  - "[[MOC-SymbioLink]]"
  - "[[ADR-001-Perimetro-Docker-Zero-Trust-y-Storage-S3]]"
  - "[[ADR-005-Gateway-Redis-Fail-Closed-y-Layerbase]]"
  - "[[ADR-009-ms-plan-Imagen-Docker-y-Servicios-en-Compose]]"
  - "[[Estrategia-Frontend-Angular-SSR-CSR]]"
---

# ADR-010: Imágenes del Gateway y del Web Client y perfil `apps` completo

> [!IMPORTANT]
> Con estas dos imágenes, `docker compose --profile apps up` arranca **entero**: gateway, web client y los tres procesos de `ms-plan`. Desde fuera solo se ven el `3000` y el `4200`.

## Contexto
El compose declaraba `api-gateway` y `web-client` bajo el perfil `apps` con `build:`, pero ninguno tenía `Dockerfile`, así que el perfil no arrancaba. [[ADR-009-ms-plan-Imagen-Docker-y-Servicios-en-Compose|ADR-009]] dejó listo `ms-plan`; faltaba cerrar el circuito para la Tarea 3.1 (flujo E2E del equipo).

## Decisión
1. **Gateway (NestJS, ESM).** Tres etapas sobre `node:24-alpine`: compilar, instalar solo dependencias de producción (`yarn workspaces focus --production`) y un runtime que copia únicamente `dist/` y esas dependencias (98 paquetes, sin `vitest`, `typescript` ni `oxlint`). Corre como `node`.
2. **Yarn 4 fijado en la imagen.** El gateway no declara `packageManager` ni `nodeLinker`; Yarn 4 usaría Plug'n'Play por defecto, algo con lo que el código nunca se ha ejecutado. La imagen fija `yarn@4.18.1` y `YARN_NODE_LINKER=node-modules` por entorno, **sin tocar archivos del proyecto**. El web client ya fija su versión con `packageManager`.
3. **Web client (Angular SSR).** Dos etapas: `yarn build` y un runtime con **solo** `dist/symbiolink-web-client` (sin fuentes, sin `node_modules`). La galería `/dev/ui` no forma parte de la build de producción: responde 404.
4. **Node 24 LTS.** Angular exige `^22.22.3 || ^24.15.0 || >=26`.
5. **Clave JWT: solo la pública, de solo lectura.** El gateway monta `keys/public.key` en `/run/keys/public.key`. La privada es de `ms-identity` y nunca entra en estos contenedores. El montaje usa `create_host_path: false`: si falta el archivo, Compose falla en voz alta en lugar de crear una carpeta con ese nombre.
6. **`NG_ALLOWED_HOSTS` obligatorio en la práctica.** `angular.json` trae `allowedHosts: []`, así que el SSR responde 400 a todo hasta listar los hosts. El compose lo toma de `NG_ALLOWED_HOSTS` (por defecto `localhost,127.0.0.1`).
7. **Orden de arranque con salud.** Healthcheck en ambos (`/health` en el gateway, `/` en el web client, con `fetch` de Node porque Alpine no trae `curl`) y `web-client` espera a `api-gateway` en estado `healthy`.
8. **Sin secretos en las imágenes.** Cada `.dockerignore` excluye `.env*` (salvo `.env.example`), `.git`, `.yarn`, `node_modules`, `dist`, tests y, en el web client, `__screenshots__` y `DESIGN.md`.

## Verificación
Con el perfil `apps` completo, un Postgres desechable con el DDL oficial (sin tocar Neon) y un RabbitMQ con la topología real, **desde fuera y con JWT RS256 firmados**:
- Gateway: `/health` 200; sin token 401; token basura 401.
- `GET /api/v1/plans/me` antes de registrarse: 409 `ERR_SUBSCRIPTION_NOT_READY_409` con `Retry-After: 5` (propagado por el proxy).
- Tras publicar `identity.user.registered`: 200 `BASICO`; `upgrade` → `PRO`; `downgrade` → `BASICO`; los eventos llegan en orden a `profile.entitlements-changed.queue`.
- **Suplantación:** con el token de la cuenta A y `X-Account-Id` de la cuenta B, el gateway descarta la cabecera y todo opera sobre A; B queda intacta.
- Web client: `/valeria.arch` llega renderizado en servidor (con `<h1>` y JSON-LD), `/auth` 200, `/dev/ui` 404 y un `Host` no autorizado 400.

## Consecuencias
**Positivas**
- La Tarea 3.1 ya tiene un entorno reproducible con un solo comando.
- Imágenes sin toolchain ni secretos, con usuario no-root.
- Los puertos publicados siguen siendo solo 3000 y 4200.

**Negativas / deuda**
- Las demás rutas del gateway (`/profiles`, …) apuntan a servicios que aún no existen en el compose: darán `502` hasta que `ms-profile` tenga imagen. `/auth` ya llega a `ms-identity` (servicio añadido en la rama `feat/ms-identity-docker-compose-service`, [[ADR-011-ms-identity-Argon2id-JWT-RS256-Blacklist-y-Outbox]]).
- El compose construye `ms-plan` tres veces (con caché).
- `keys/public.key` debe generarse antes (`node infra/scripts/generate-jwt-keys.mjs`); no existe por defecto.
- `apps/symbiolink-api-gateway/` contiene un repositorio Git anidado (`.git`), resto de `nest new`, que conviene eliminar para no confundir herramientas; no se ha tocado.
- Las imágenes se construyen con las versiones fijadas en los lockfiles, pero la etiqueta `node:24-alpine` es móvil: conviene fijar el digest cuando haya CI.

## Diferido
- Imágenes de `ms-identity`, `ms-profile`, `ms-media`, `ms-template` y `ms-analytics`.
- CI que construya las imágenes y ejecute este mismo recorrido.

---
[[MOC-SymbioLink]] · [[ADR-001-Perimetro-Docker-Zero-Trust-y-Storage-S3]] · [[ADR-005-Gateway-Redis-Fail-Closed-y-Layerbase]] · [[ADR-009-ms-plan-Imagen-Docker-y-Servicios-en-Compose]] · [[Estrategia-Frontend-Angular-SSR-CSR]]
