---
title: "Catálogo Completo de Contratos y Endpoints REST: SymbioLink"
type: spec
status: permanent
tags:
  - api/rest
  - contracts/http
  - architecture/gateway
aliases:
  - "Endpoints Catalog"
  - "REST API Specification"
date: 2026-10-16
updated: 2026-11-20
related:
  - "[[MOC-SymbioLink]]"
  - "[[04-node-nestjs-gateway-eda]]"
  - "[[Catalogo-Eventos-AMQP-RabbitMQ]]"
  - "[[ADR-017-Revocacion-de-Sesiones-por-Cuenta-en-Redis]]"
---

# 🌐 Catálogo de Contratos y Endpoints REST (SymbioLink)

Este catálogo documenta la totalidad de los contratos HTTP expuestos a través del **API Gateway** (puerto 3000 / 8080) hacia el cliente web y aplicaciones externas, organizados por fase del ciclo de vida.

> [!NOTE]
> Todo endpoint privado requiere cabecera `Authorization: Bearer <JWT>`. El API Gateway valida el token, verifica que el `jti` no esté en la lista negra de Redis, e inyecta las cabeceras internas de confianza `X-Account-Id` y `X-User-Role` antes de remitir la petición al microservicio correspondiente.

---

## 📋 Catálogo Consolidado de Endpoints

### 1. Fase 1 · Registro, Autenticación y Alta de Perfil

| Método | Ruta (API Gateway) | Microservicio Destino | Comando / Caso de Uso | Códigos HTTP Esperados |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | `ms-identity` | `RegisterAccount` | `201 Created` / `409 EmailAlreadyExists` |
| `POST` | `/api/v1/auth/login` | `ms-identity` | `LogIn` | `200 OK` (`accessToken` + `refreshToken` en el cuerpo) / `401 InvalidCredentials` / `403 UserSuspended` / `423 AccountLocked` |
| `POST` | `/api/v1/auth/refresh` | `ms-identity` | `RefreshSession` | `200 OK` (par nuevo; el token usado queda revocado) / `401 InvalidRefreshToken` / `403 UserSuspended` |
| `POST` | `/api/v1/auth/logout` | `ms-identity` | `LogOut` (JTI Blacklist) | `204 No Content` / `401 Unauthenticated` / `503 SessionStoreUnavailable` |
| `POST` | `/api/v1/profiles` | `ms-profile` | `CreateProfile` | `201 Created` / `403 ProfileLimitReached` / `409 EntitlementsNotReady` / `422 ValidationError` |
| `POST` | `/api/v1/profiles/:id/claim-username` | `ms-profile` | `ClaimUsername` | `200 OK` / `403 ProfileAccessDenied` / `409 UsernameAlreadyTaken` / `409 InvalidState` / `422 InvalidUsername` |
| `GET`  | `/api/v1/plans` | `ms-plan` | `ListPlanCatalog` (catálogo vigente desde BD con `tier`, `name`, `priceMonthlyUsd`, `maxProfiles`, `maxActiveLinks` y `entitlements`) | `200 OK` / `401 Unauthenticated` |
| `GET`  | `/api/v1/plans/me` | `ms-plan` | `GetAccountPlan` | `200 OK` / `401 Unauthenticated` / `409 SubscriptionNotReady` |

### Códigos RFC 9457 en `ms-plan` (Fase 1)

| HTTP | `code` | `type` | Cuándo ocurre |
| :---: | :--- | :--- | :--- |
| `401` | `ERR_UNAUTHENTICATED_401` | `https://errors.symbiolink.io/v1/unauthenticated` | Falta o no es UUID la cabecera interna `X-Account-Id` (ver [[ADR-007-ms-plan-Dominio-Inmutable-Strategy-e-Inbox-Idempotente]]). |
| `404` | `ERR_NOT_FOUND_404` | `https://errors.symbiolink.io/v1/resource-not-found` | La ruta no existe (con `DEBUG=False`). |
| `409` | `ERR_INVALID_PLAN_TRANSITION_409` | `https://errors.symbiolink.io/v1/invalid-plan-transition` | `upgrade` desde un plan que no es `BASICO`, o `downgrade` desde `BASICO` ([[ADR-008-ms-plan-Cambio-de-Plan-con-Outbox-Transaccional-y-Relay]]). |
| `409` | `ERR_SUBSCRIPTION_NOT_READY_409` | `https://errors.symbiolink.io/v1/subscription-not-ready` | Aún no llegó `UserRegisteredIntegrationEvent` a `plan_core.subscriptions` (incluye `Retry-After: 5`). |
| `500` | `ERR_INTERNAL_500` | `https://errors.symbiolink.io/v1/internal-server-error` | Error no controlado. |

`GET /api/v1/plans/me` responde `{ subscriptionId, accountId, tier, name, status, price, currency, currentPeriodStart, currentPeriodEnd, entitlements{ maxProfiles, maxActiveLinks, premiumTemplates, removeBranding, scheduledLinks, advancedAnalytics } }`; `maxActiveLinks = -1` significa ilimitado y `currentPeriodEnd = null` periodo abierto. Detalle: [[Spec-ms-plan-Fase-1-Aprovisionamiento]].

---

### 2. Fase 2 · Personalización de Perfil y Apariencia

| Método | Ruta (API Gateway) | Microservicio Destino | Comando / Caso de Uso | Códigos HTTP Esperados |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/media/upload` | `ms-media` | `UploadImage` | `201 Created` / `200 OK` (ya existía) / `401 Unauthenticated` / `413 PayloadTooLarge` / `415 ImageRejected` / `422 ValidationError` |
| `PATCH`| `/api/v1/profiles/:id/details` | `ms-profile` | `UpdateProfileDetails` | `200 OK` / `403 Forbidden` (Anti-IDOR) |
| `PATCH`| `/api/v1/profiles/:id/avatar` | `ms-profile` | `ChangeAvatar` | `200 OK` / `422 InvalidAvatarUrl` |
| `PUT`  | `/api/v1/profiles/:id/social-links` | `ms-profile` | `UpdateSocialLinks` (`{ socialLinks: [{ platform, url }] }`, máx. `8`, plataformas `instagram`/`youtube`/`tiktok`/`x`/`github`/`linkedin`/`facebook`/`twitch`, esquema `https://` y host válido; persistido en bloque `SOCIALS_GROUP` idempotente) | `200 OK` / `401` / `403 ERR_PROFILE_ACCESS_DENIED_403` / `422 ERR_VALIDATION_422` |
| `GET`  | `/api/v1/profiles/:id/blocks` | `ms-profile` | `ListContentBlocks` (lista bloques gestionables `HEADER`, `MEDIA_EMBED`, `CONTACT` ordenados) | `200 OK` / `403 ERR_PROFILE_ACCESS_DENIED_403` |
| `POST` | `/api/v1/profiles/:id/blocks` | `ms-profile` | `AddContentBlock` (`HEADER`, `MEDIA_EMBED`, `CONTACT`, `LINK`, `CONTAINER`) | `201 Created` / `403` / `422 ERR_VALIDATION_422` |
| `PATCH` | `/api/v1/profiles/:id/blocks/:blockId` | `ms-profile` | `UpdateContentBlock` (actualiza `configuration` y/o `active`) | `200 OK` / `403` / `404` / `422` |
| `DELETE` | `/api/v1/profiles/:id/blocks/:blockId` | `ms-profile` | `DeleteContentBlock` | `204 No Content` / `403` / `404` |
| `PUT`  | `/api/v1/profiles/:id/blocks/reorder` | `ms-profile` | `ReorderContentBlocks` (`{ blockIds: string[] }`) | `200 OK` / `403` / `422` |
| `PATCH`| `/api/v1/profiles/:id/template` | `ms-profile` | `SelectTemplate` (consulta `profile_core.template_policies`; `"minimal"` respaldo permanente) | `200 OK` / `403 ERR_TEMPLATE_SELECTION_REJECTED_403` / `422 ERR_VALIDATION_422` |
| `PATCH`| `/api/v1/profiles/:id/username` | `ms-profile` | `ChangeUsername` | `200 OK` / `409 UsernameAlreadyTaken` |
| `GET`  | `/api/v1/templates` *(pública en Gateway · T-05.4)* | `ms-template` | `ListTemplates` (`?category=&isPremium=`; solo activos para público) | `200 OK` / `422 ERR_VALIDATION_422` |
| `GET`  | `/api/v1/templates/:code` *(pública en Gateway · T-05.4)* | `ms-template` | `GetTemplateByCode` (tokens BSON validados para selector y SSR) | `200 OK` / `404 ERR_TEMPLATE_NOT_FOUND_404` |


#### Contrato de `GET /api/v1/media/files/{accountId}/{profileId}/{hash}.webp` (`ms-media`, público)

Lectura anónima y estable de una imagen ya procesada (avatar o banner de una página pública). `ms-media` lee el objeto con sus propias credenciales: el bucket sigue privado y ninguna URL firmada llega al navegador. Como el nombre del objeto es el SHA-256 de su contenido, la respuesta es inmutable: `Cache-Control: public, max-age=31536000, immutable`, `Content-Type: image/webp`, `X-Content-Type-Options: nosniff`.

| HTTP | `code` | Cuándo ocurre |
| :---: | :--- | :--- |
| `200` | n/a | La imagen existe. |
| `404` | `ERR_NOT_FOUND_404` | No existe, o la ruta no es exactamente `<uuid>/<uuid>/<sha256 en minúsculas>.webp` (cualquier otra forma nunca llega al almacenamiento). |

El gateway la expone como ruta pública **solo** para `GET` y con esa forma estricta (sin `%`, `..` ni mayúsculas); el resto de `/api/v1/media/**` exige sesión.

#### Contrato de `POST /api/v1/media/upload` (`ms-media`, US-06)

`multipart/form-data`. La identidad sale de `X-Account-Id` (la inyecta el gateway); el cuerpo nunca puede elegir cuenta.

| Campo | Obligatorio | Valores |
| :--- | :---: | :--- |
| `file` | sí | Imagen JPEG, PNG, WebP o **GIF** (el tipo real se verifica por magic number, no por `Content-Type` ni extensión). Máximo `MAX_UPLOAD_SIZE_BYTES` (5 MiB por defecto). |
| `category` | sí | `avatar` (máx. 400x400) o `banner` (máx. 1920x1080). |
| `profileId` | sí | UUID del perfil de la cuenta al que pertenece la imagen (identificador `/<cuenta>/<perfil>`). |

Todo se almacena como **WebP** (calidad 85, sin EXIF); un GIF animado queda como WebP animado (máx. 300 fotogramas y 50 M de píxeles sumando todos los fotogramas). La misma imagen en el mismo perfil no se reprocesa: devuelve el activo existente.

Respuesta `201 Created` (nuevo) o `200 OK` (deduplicado):
`{ assetId, profileId, path, url, urlExpiresInSeconds, publicUrl, mimeType, sizeBytes, deduplicated }`, donde `path` es `/<accountId>/<profileId>/<hash>.webp`, `publicUrl` es la dirección **estable y sin vencimiento** (`/api/v1/media/files/<accountId>/<profileId>/<hash>.webp`) que debe guardarse en el perfil, `url` es una URL prefirmada de 15 min (`urlExpiresInSeconds: 900`) solo para descarga inmediata y `mimeType` es siempre `image/webp`.

| HTTP | `code` | Cuándo ocurre |
| :---: | :--- | :--- |
| `401` | `ERR_UNAUTHENTICATED_401` | Falta o no es UUID la cabecera `X-Account-Id`. |
| `413` | `ERR_PAYLOAD_TOO_LARGE_413` | El archivo supera el máximo (se corta mientras se lee, y por `Content-Length` antes de procesar). El gateway ya rechaza en el borde, con el mismo código, un `Content-Length` mayor que `MAX_REQUEST_BODY_BYTES` (5 308 416 por defecto = 5 MiB + 64 KiB de encuadre); el cliente puede ver el 413 o un corte de conexión, nunca un `502`. |
| `415` | `ERR_IMAGE_REJECTED_415` | Vacío, corrupto, tipo real no permitido, bomba de descompresión o animación excesiva. |
| `422` | `ERR_VALIDATION_422` | Falta `file`, `category` no válida o `profileId` no es UUID. |
| `500` | `ERR_INTERNAL_500` | Error no controlado. |

> [!NOTE]
> `ms-media` no consulta a `ms-profile`: no comprueba que `profileId` exista. Como la cuenta sale siempre del gateway, solo se puede escribir en el propio espacio `/<cuenta>/...`. `PATCH /profiles/:id/avatar` de `ms-profile` es quien valida que la URL del avatar pertenezca a la cuenta.

---

### 3. Fase 3 · Gestión de Enlaces y Programación

| Método | Ruta (API Gateway) | Microservicio Destino | Comando / Caso de Uso | Códigos HTTP Esperados |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/profiles/:id/links` | `ms-profile` | `CreateLink` | `201 Created` / `403 LinkLimitReached` |
| `PATCH`| `/api/v1/profiles/:id/links/:linkId/activate` | `ms-profile` | `ActivateLink` | `200 OK` / `403 LinkLimitReached` |
| `PATCH`| `/api/v1/profiles/:id/links/:linkId/deactivate`| `ms-profile` | `DeactivateLink` | `200 OK` |
| `PATCH`| `/api/v1/profiles/:id/links/:linkId` | `ms-profile` | `UpdateLink` | `200 OK` |
| `PUT`  | `/api/v1/profiles/:id/links/reorder` | `ms-profile` | `ReorderLinks` | `200 OK` |
| `PATCH`| `/api/v1/profiles/:id/links/:linkId/schedule`| `ms-profile` | `ScheduleLink` | `200 OK` / `403 LinkScheduleRejected` |
| `DELETE`| `/api/v1/profiles/:id/links/:linkId` | `ms-profile` | `DeleteLink` | `204 No Content` |

---

### 4. Fase 4 · Cambio de Plan, Cobro de Suscripción, Ciclo de Vida y Reembolsos

| Método | Ruta (API Gateway) | Microservicio Destino | Comando / Caso de Uso | Códigos HTTP Esperados |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/payments/checkout-sessions` | `ms-payment` | `CreateCheckoutSession` (`PRO` / `ULTRA`, solo `MONTHLY`: `ANNUAL` → `422 ERR_VALIDATION_422`) | `201 Created` / `401` / `409 DuplicatePendingPayment` / `422` |
| `GET`  | `/api/v1/payments/latest` | `ms-payment` | `GetPayment.executeLatest` (recuperación tras recarga; `?status=SUCCEEDED` opcional; anti-IDOR `accountId`) | `200 OK` / `401` / `404 ERR_PAYMENT_NOT_FOUND_404` |
| `GET`  | `/api/v1/payments/:paymentId` | `ms-payment` | `GetPayment` (anti-IDOR `(id, accountId)`) | `200 OK` / `401` / `404 PaymentNotFound` |
| `POST` | `/api/v1/payments/:paymentId/mock-outcome` | `ms-payment` | `SimulateMockOutcome` (solo con `PAYMENT_GATEWAY_PROVIDER=mock` explícito, anti-IDOR) | `200 OK` / `401` / `403` / `404` / `409 InvalidPaymentState` |
| `POST` | `/api/v1/payments/:paymentId/refund` | `ms-payment` | `RequestRefund` (US-17: 100 % en `<= 48h` desde `paidAt`, prorrateo a 30d después; anti-IDOR `(id, accountId)`) | `200 OK` / `401 Unauthenticated` / `404 ERR_PAYMENT_NOT_FOUND_404` / `409 ERR_INVALID_PAYMENT_STATE_409` |
| `POST` | `/api/v1/plans/upgrade` *(retirado en Sprint 03)* | `ms-plan` | Upgrade directo deshabilitado para clientes (ADR-016 §8) | `403 ERR_DIRECT_UPGRADE_DISABLED_403` |
| `POST` | `/api/v1/plans/downgrade` | `ms-plan` | `DowngradeToBasic` (bajada inmediata) | `200 OK` / `401 Unauthenticated` / `409 InvalidPlanTransition` / `409 SubscriptionNotReady` |
| `POST` | `/api/v1/plans/cancel` | `ms-plan` | `CancelSubscriptionAtPeriodEnd` (US-12: marca `cancel_at_period_end = true`, conserva derechos hasta `currentPeriodEnd`, idempotente) | `200 OK` / `401 ERR_UNAUTHENTICATED_401` / `409 ERR_INVALID_PLAN_TRANSITION_409` / `409 ERR_SUBSCRIPTION_NOT_READY_409` |
| `PATCH`| `/api/v1/profiles/:id/branding` | `ms-profile` | `HideBranding` (`removeBranding`) | `200 OK` / `403 ERR_BRANDING_HIDE_REJECTED_403` |
| `GET`  | `/api/v1/profiles/custom-templates` | `ms-profile` | `ListCustomTemplates` (anti-IDOR `accountId`) | `200 OK` / `401` |
| `POST` | `/api/v1/profiles/custom-templates` | `ms-profile` | `CreateCustomTemplate` (cuota `maxCustomTemplates`: BASICO 0, PRO 1, ULTRA 5; plantilla base existente, activa y permitida; tokens validados) | `201 Created` / `403 CUSTOM_TEMPLATE_QUOTA_REJECTED` / `422` |
| `PATCH`| `/api/v1/profiles/custom-templates/:id` | `ms-profile` | `UpdateCustomTemplate` (anti-IDOR `(id, accountId)`) | `200 OK` / `404` / `422` |
| `DELETE`| `/api/v1/profiles/custom-templates/:id` | `ms-profile` | `DeleteCustomTemplate` (desasigna los perfiles que lo usaban) | `204 No Content` / `404` |
| `PATCH`| `/api/v1/profiles/:id/custom-template` | `ms-profile` | `AssignCustomTemplate` (`customTemplateId` o `null` para volver a la plantilla base) | `200 OK` / `404` |
| `GET`  | `/api/v1/link-sources` | `ms-profile` | `ListLinkSources` (catálogo público de fuentes activas, con búsqueda) | `200 OK` |
| `GET` / `POST` / `PATCH` | `/api/v1/admin/link-sources[/:sourceId]` | `ms-profile` | `ManageLinkSources` (solo `ROLE_ADMIN`) | `200` / `201` / `403` / `409` |
| `GET`  | `/api/v1/go/:id` | `ms-profile` | `ResolveGoLink` (enlace normal o red social; registra `analytics.link.clicked` con `targetType`) | `302` / `404` |
| `GET`  | `/api/v1/admin/payments/blocked-cards` | `ms-payment` | `ListBlockedCards` (solo `ROLE_ADMIN`) | `200 OK` / `403` |
| `GET`  | `/api/v1/admin/payments/error-logs` | `ms-payment` | `ListPaymentErrorLogs` (solo `ROLE_ADMIN`) | `200 OK` / `403` |
| `POST` | `/api/v1/admin/payments/blocked-cards/:id/unblock` | `ms-payment` | `UnblockCard` (motivo auditado, solo `ROLE_ADMIN`) | `200 OK` / `403` / `404` |

> [!WARNING] Seguridad en Webhooks (`ms-payment`)
> `POST /api/v1/payments/webhooks/mock` existe **únicamente dentro de la red interna** (`ms-payment`) autenticado por firma exacta (`X-Payment-Signature`). El API Gateway **no** expone `/api/v1/payments/webhooks/*` como ruta pública.

---

### 5. Fase 5 · Fachada Pública, Redirección y Analíticas

| Método | Ruta (API Gateway) | Microservicio Destino | Comando / Caso de Uso | Códigos HTTP Esperados |
| :--- | :--- | :--- | :--- | :--- |
| `GET`  | `/api/v1/public/profiles/:username` | `ms-profile` | `Consulta Pública SSR` (expone perfil, `links` visibles, `blocks` activos [`HEADER`/`MEDIA_EMBED`/`CONTACT`] y `socialLinks` ordenados; `noindex` si suspendido) | `200 OK` / `404 NotFoundOrSuspended` |
| `POST` | `/api/v1/analytics/visits` | `ms-analytics` | `RegisterVisit` (Beacon) | `202 Accepted` |
| `GET`  | `/go/:linkId` | `ms-profile` / `ms-analytics`| `OpenLink` | `302 Found` (Redirect) + Evento `LinkClicked` |
| `GET`  | `/api/v1/analytics/profiles/:id/dashboard` | `ms-analytics` | `GetProfileRollups` (`?from=YYYY-MM-DD&to=YYYY-MM-DD` opcional UTC; defecto últimos `7` días `[hoy-6, hoy]`, máx. `90` días; mantiene `todayVisits`/`totalVisits`/`todayClicks`/`totalClicks`/`links` y añade `period`, `dailySeries` y `topLinks` ordenados desc) | `200 OK` / `401 ERR_UNAUTHENTICATED_401` / `403 ERR_PROFILE_ACCESS_DENIED_403` / `422 ERR_VALIDATION_422` |

#### Contrato de `GET /api/v1/analytics/profiles/{id}/dashboard` (`ms-analytics`, US-14)

Consulta CQRS de solo lectura sobre los rollups diarios (`analytics_cqrs.daily_profile_rollups` y `daily_link_rollups`); nunca lee las tablas crudas. Requiere sesión: el gateway inyecta `X-Account-Id` desde el JWT y el cuerpo nunca elige cuenta.

| Parámetro | Dónde | Obligatorio | Regla |
| :--- | :---: | :---: | :--- |
| `id` | ruta | sí | UUID del perfil. Debe pertenecer a la cuenta autenticada (anti-IDOR). |
| `from` | query | no | Fecha `YYYY-MM-DD` **UTC**, valor único. Por defecto `to − 6 días`. |
| `to` | query | no | Fecha `YYYY-MM-DD` **UTC**, valor único. Por defecto hoy (UTC). |

Reglas del rango (todas se validan antes de consultar la base):
- Las dos fechas son días de calendario reales (`2026-02-30` es inválido) y `from ≤ to`.
- El rango es **inclusivo en ambos extremos** y mide como máximo **90 días** (90 se admite, 91 se rechaza).
- Sin parámetros se devuelven los últimos **7 días** `[hoy−6, hoy]`.
- Un parámetro repetido (`?from=a&from=b`) o con formato incorrecto es un `422`, nunca un `500`.
- Todo se calcula en UTC: «hoy» y los días de la serie no dependen de la zona horaria del servidor ni del cliente.

Respuesta `200 OK`:
```json
{
  "profileId": "81f82904-958e-4a24-901c-798c333edd9e",
  "todayVisits": 3,
  "totalVisits": 10,
  "todayClicks": 2,
  "totalClicks": 7,
  "links": [{ "linkId": "4444…", "todayClicks": 2, "totalClicks": 7 }],
  "period": { "from": "2026-11-10", "to": "2026-11-12", "totalVisits": 4, "totalClicks": 7 },
  "dailySeries": [
    { "date": "2026-11-10", "visits": 0, "clicks": 1 },
    { "date": "2026-11-11", "visits": 4, "clicks": 6 },
    { "date": "2026-11-12", "visits": 0, "clicks": 0 }
  ],
  "topLinks": [
    { "linkId": "4444…", "clicks": 6 },
    { "linkId": "5555…", "clicks": 1 }
  ]
}
```

- `todayVisits`, `totalVisits`, `todayClicks`, `totalClicks` y `links` son **acumulados históricos** del perfil y **no dependen del rango** (se mantienen por compatibilidad con la versión anterior).
- `period` suma **solo** el rango pedido.
- `dailySeries` trae **un punto por cada día del rango**, en orden ascendente y con `0` en los días sin actividad (nunca faltan días).
- `topLinks` agrupa los clics del rango por enlace y se ordena por `clicks` descendente; en empate, por `linkId` ascendente. Solo aparecen enlaces con clics en el rango.
- Un perfil sin actividad responde `200` con ceros, la serie completa y `topLinks: []`; no es un `404`.

| HTTP | `code` | Cuándo ocurre |
| :---: | :--- | :--- |
| `401` | `ERR_UNAUTHENTICATED_401` | Falta la cabecera interna `X-Account-Id`. |
| `403` | `ERR_PROFILE_ACCESS_DENIED_403` | El perfil pertenece a otra cuenta, o `ms-analytics` aún no recibió `profile.created` (consistencia eventual: se reintenta unos segundos después de registrarse). |
| `403` | `ERR_ANALYTICS_PERIOD_RESTRICTED_403` | Cuenta sin derecho `advancedAnalytics` (`BASICO`) solicitando un rango superior a `7` días o anterior a la ventana de los últimos `7` días UTC (`T-05.S2`). |
| `422` | `ERR_VALIDATION_422` | `id` no es UUID, fecha inválida o repetida, `from > to`, o rango mayor de 90 días. |

> [!NOTE] Tope por nivel en servidor (`T-05.S2`)
> `ms-analytics` proyecta `advancedAnalytics` desde `plan.entitlements.changed` en `analytics_cqrs.account_entitlements` (por defecto `BASICO`, máx. `7` días UTC) y aplica el límite también en la API.

---

### 6. Fase 6 · Administración del Sistema (`ROLE_ADMIN`)

| Método | Ruta (API Gateway) | Microservicio Destino | Comando / Caso de Uso | Códigos HTTP Esperados |
| :--- | :--- | :--- | :--- | :--- |
| `GET`  | `/api/v1/admin/templates` | `ms-template` | `ListAdminTemplates` (incluye activos, borradores y desactivados; filtros opcionales `?category=&isPremium=&active=`) | `200 OK` / `401` / `403` |
| `POST` | `/api/v1/admin/templates` | `ms-template` | `CreateTemplate` | `201 Created` / `401` / `403` / `409` / `422` |
| `PATCH`| `/api/v1/admin/templates/:id` | `ms-template` | `UpdateTemplate` (actualiza nombre, descripción, categoría, `isPremium`, `previewImageUrl`, `tokens`; emite `template.policy.changed` si está activo y cambia `isPremium`) | `200 OK` / `401` / `403` / `404` / `422` |
| `PATCH`| `/api/v1/admin/templates/:id/publish` | `ms-template` | `PublishTemplate` | `200 OK` / `401` / `403` / `404` |
| `PATCH`| `/api/v1/admin/templates/:id/deactivate` | `ms-template` | `DeactivateTemplate` | `200 OK` / `401` / `403` / `404` / `409` |
| `PATCH`| `/api/v1/admin/plans/:tier/limits` *(T-04.11)* | `ms-plan` | `ChangePlanLimits` (cuerpo `{ maxProfiles: number (>=1), maxActiveLinks: number (>=1 o -1) }`; actualiza `plan_core.plan_features`, emite `plan.entitlements.changed` en lotes acotados por cuenta del tier y registra auditoría sin PII; devuelve `{ tier, name, maxProfiles, maxActiveLinks, updatedAccounts, outboxEventsQueued }`) | `200 OK` / `401 ERR_UNAUTHENTICATED_401` / `403 ERR_FORBIDDEN_403` / `404 ERR_NOT_FOUND_404` / `422 ERR_VALIDATION_422` |
| `GET`  | `/api/v1/admin/plans/accounts` | `ms-plan` | `ListAccountPlans` (`?ids=<uuid>,<uuid>`, hasta 100 ids, una sola consulta; devuelve `{ items: [{ accountId, tier, status }] }`; una cuenta sin suscripción no aparece. Lo usa la columna **Plan actual** de la tabla de cuentas del panel admin) | `200 OK` / `401 ERR_UNAUTHENTICATED_401` / `403 ERR_FORBIDDEN_403` / `422 ERR_VALIDATION_422` |
| `PATCH`| `/api/v1/admin/plans/accounts/:accountId` | `ms-plan` | `AssignAccountPlan` (asigna nivel `BASICO`/`PRO`/`ULTRA` a una cuenta específica, emite `plan.entitlements.changed` y audita sin PII) | `200 OK` / `401` / `403` / `422` |
| `GET`  | `/api/v1/admin/users` | `ms-identity` | `ListAccountsForAdmin` (`?page=&size=&q=&status=`, búsqueda parametrizada por email/UUID y estado `ACTIVE`/`SUSPENDED`; devuelve `accountId`, `maskedEmail`, `role`, `status`, `createdAt`) | `200 OK` / `401 ERR_UNAUTHENTICATED_401` / `403 ERR_FORBIDDEN_403` / `422 ERR_VALIDATION_422` |
| `PATCH`| `/api/v1/admin/users/:id/suspend` | `ms-identity` | `SuspendAccount` (idempotente; revoca `refresh_sessions`, escribe `jwt:account:blocked:<id>` en Redis y publica `identity.user.suspended` en Outbox; ver [[ADR-017-Revocacion-de-Sesiones-por-Cuenta-en-Redis]]) | `200 OK` / `401 ERR_UNAUTHENTICATED_401` / `403 ERR_FORBIDDEN_403` / `404 ERR_ACCOUNT_NOT_FOUND_404` / `409 ERR_CANNOT_SUSPEND_SELF_409` / `503 ERR_SESSION_STORE_UNAVAILABLE_503` |
| `PATCH`| `/api/v1/admin/users/:id/reactivate` | `ms-identity` | `ReactivateAccount` (idempotente; borra `jwt:account:blocked:<id>` en Redis y publica `identity.user.reactivated` en Outbox) | `200 OK` / `401 ERR_UNAUTHENTICATED_401` / `403 ERR_FORBIDDEN_403` / `404 ERR_ACCOUNT_NOT_FOUND_404` / `503 ERR_SESSION_STORE_UNAVAILABLE_503` |

---

## 🛡️ Mitigación de Vulnerabilidades y Formato de Error RFC 9457

> [!NOTE]
> El estándar RFC 9457 (publicado en julio 2023) deroga formalmente al RFC 7807 manteniendo la compatibilidad con el media type `application/problem+json` y clarificando la resolución de URIs en `type`.

- **Protección Anti-IDOR:** Toda consulta o mutación en `ms-profile` debe resolver por la tupla `(id, accountId)`. Si el perfil no pertenece a la cuenta identificada en el JWT, se responderá `403 Forbidden`.
- **Formato Estándar de Excepción:**
```json
{
  "type": "https://errors.symbiolink.io/v1/profile-limit-reached",
  "title": "Profile Limit Reached",
  "status": 403,
  "detail": "Maximum number of profiles (1) reached for current plan tier.",
  "instance": "/api/v1/profiles",
  "code": "ERR_PROFILE_QUOTA_403",
  "timestamp": "2026-10-16T04:00:00Z",
  "traceId": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"
}
```

### Códigos RFC 9457 en `ms-identity` (Fase 1)

| Código | HTTP | Cuándo |
| :--- | :--- | :--- |
| `ERR_EMAIL_ALREADY_EXISTS_409` | 409 | Email ya registrado (sin distinguir mayúsculas ni espacios). |
| `ERR_INVALID_CREDENTIALS_401` | 401 | Email inexistente o contraseña errónea (misma respuesta). |
| `ERR_INVALID_REFRESH_TOKEN_401` | 401 | Refresh token inexistente, caducado o ya canjeado. |
| `ERR_UNAUTHENTICATED_401` | 401 | Logout sin `X-Account-Id` del gateway, bearer inválido o de otra cuenta. |
| `ERR_ACCOUNT_SUSPENDED_403` / `ERR_ACCOUNT_PENDING_VERIFICATION_403` | 403 | Contraseña correcta pero la cuenta no puede autenticarse. |
| `ERR_VALIDATION_422` / `ERR_WEAK_PASSWORD_422` | 422 | Cuerpo ilegible, campos vacíos, email malformado o contraseña fuera de 8 a 128. |
| `ERR_ACCOUNT_LOCKED_423` | 423 | 5 fallos seguidos: bloqueo de 15 minutos, con `Retry-After`. |
| `ERR_SESSION_STORE_UNAVAILABLE_503` | 503 | Redis no responde en el logout (fail-closed). |

Respuesta de `login` y `refresh`: `{"accessToken": "…", "refreshToken": "…", "tokenType": "Bearer", "expiresIn": 900}`. El refresh token **no** viaja en cookie (ver [[ADR-011-ms-identity-Argon2id-JWT-RS256-Blacklist-y-Outbox]]).
> [!NOTE] Salud y acceso desde el navegador (verificado en el E2E)
> `ms-profile` publica su salud solo en `/actuator/health` (no existe `/health`). El servidor SSR del web client reenvía `/api/*` al gateway (variable `API_GATEWAY_URL`), por lo que el navegador usa el mismo origen y no necesita CORS. Ver [[ADR-014-Integracion-E2E-Proxy-SSR-ms-profile-en-Compose-y-Postgres-Desechable]].

### Códigos RFC 9457 en `ms-profile` (Fase 1)

| HTTP | `code` | `type` | Cuándo ocurre |
| :---: | :--- | :--- | :--- |
| `401` | `ERR_AUTH_401` | `https://errors.symbiolink.io/v1/unauthorized` | Falta o no es UUID la cabecera interna `X-Account-Id` (ver [[ADR-013-ms-profile-Identidad-por-Cabecera-y-Cuota-No-Lista]]). |
| `403` | `ERR_PROFILE_QUOTA_403` | `https://errors.symbiolink.io/v1/profile-limit-reached` | `currentProfiles >= max_profiles` bajo `LockModeType.PESSIMISTIC_WRITE`. |
| `403` | `ERR_PROFILE_ACCESS_DENIED_403` | `https://errors.symbiolink.io/v1/profile-access-denied` | `{id}` no es UUID, no existe o pertenece a otra cuenta (`findByIdAndAccountId` vacío). |
| `409` | `ERR_ENTITLEMENTS_NOT_READY_409` | `https://errors.symbiolink.io/v1/entitlements-not-ready` | Aún no llegó `UserRegisteredIntegrationEvent` a `profile_core.entitlements_projections` (incluye `Retry-After: 5`). |
| `409` | `ERR_USERNAME_TAKEN_409` | `https://errors.symbiolink.io/v1/username-already-taken` | `@username` ya reclamado (prechequeo o colisión en `UNIQUE(username)`). |
| `409` | `ERR_INVALID_STATE_409` | `https://errors.symbiolink.io/v1/invalid-profile-state` | Transición de estado inválida en `ProfileState` (ej. `claimUsername` sobre perfil `ACTIVE` o `SUSPENDED`). |
| `422` | `ERR_USERNAME_INVALID_422` | `https://errors.symbiolink.io/v1/invalid-username` | Formato fuera de `^[a-z0-9_-]{3,30}$` o palabra reservada. |
| `422` | `ERR_VALIDATION_422` | `https://errors.symbiolink.io/v1/validation-error` | Cuerpo JSON mal formado o violación Bean Validation (`@NotBlank`, `@Size`). |

---

## 🔗 Referencias Cruzadas
- [[MOC-SymbioLink]]
- [[Catalogo-Eventos-AMQP-RabbitMQ]]
- [[04-node-nestjs-gateway-eda]]
- [[Seguridad-Zero-Trust-y-Anti-IDOR]]
- [[ADR-007-ms-plan-Dominio-Inmutable-Strategy-e-Inbox-Idempotente]]
- [[Spec-ms-plan-Fase-1-Aprovisionamiento]]
- [[ADR-013-ms-profile-Identidad-por-Cabecera-y-Cuota-No-Lista]]
- [[Spec-ms-profile-Fase-1-Alta-Inicial]]
