---
title: "Área: Seguridad Zero-Trust y Mitigación Anti-IDOR"
type: concept
status: permanent
tags:
  - security/zero-trust
  - security/anti-idor
  - security/jwt
aliases:
  - "Zero Trust Security"
  - "Anti-IDOR Policy"
date: 2026-10-16
updated: 2026-11-17
related:
  - "[[MOC-SymbioLink]]"
  - "[[00-constitucion-arquitecto]]"
  - "[[Catalogo-Contratos-Endpoints-REST]]"
---

# 🛡️ Área: Seguridad Zero-Trust y Mitigación Anti-IDOR (SymbioLink)

La seguridad en **SymbioLink** asume que la red interna es hostil (Zero-Trust) y aplica validación perimetral, criptografía estricta y control de accesos a nivel de datos.

---

## 🔒 1. Perímetro y Aislamiento de Red (Docker & Gateway)

- **Regla de Exposición Estricta de Puertos:**
  - En entornos de despliegue local o contenerizado (`docker-compose.yml`), **únicamente** el `api-gateway` (puerto 8080/3000) y el servidor SSR de Angular (puerto 4200) tienen permitido exponer puertos hacia la máquina anfitriona (`ports:`).
  - Los 6 microservicios internos (`ms-identity`, `ms-profile`, `ms-plan`, `ms-template`, `ms-analytics`, `ms-media`), así como `redis`, `rabbitmq` y `minio`, residen en una red bridge privada y solo utilizan `expose:`.
- **CORS por Lista Blanca:**
  - El Gateway valida el origen HTTP contra `CORS_ALLOWED_ORIGINS` explícitamente configurado. Prohibido usar comodines `*` en producción.
- **Rutas públicas acotadas y anti-traversal (`T-05.4`):**
  - El catálogo de templates (`GET /api/v1/templates` y `GET /api/v1/templates/:code`) es de lectura pública estricta solo para método `GET` sin segmentos `..` ni rutas hijas (`hasDotSegments` denegado). Toda mutación bajo `/api/v1/admin/templates/**` sigue protegida por JWT, lista negra Redis (`jti` + cuenta `ADR-017`) y `ROLE_ADMIN`.

---

## 🔑 2. Autenticación Stateless y JTI Blacklist en Redis

- **Token Stateless con Revocación Instantánea:**
  - Cada Access Token JWT incluye un identificador criptográfico único (`jti`).
  - Cuando un usuario cierra sesión (`/api/v1/auth/logout`) o es suspendido por un administrador (`/api/v1/admin/users/:id/suspend`), el `jti` se almacena en Redis con un TTL igual a la vida remanente del token (`jwt:blacklist:<jti>`).
  - Todo request autenticado consulta en Redis en <1 ms antes de permitir el paso del tráfico.

---

## 🛑 3. Mitigación de Vulnerabilidades IDOR (Insecure Direct Object Reference)

> [!WARNING]
> Confiar ciegamente en un parámetro de ruta como `DELETE /api/v1/profiles/:id/links/:linkId` permite que un atacante manipule recursos de otros usuarios cambiando el ID numérico o UUID en la URL.

### La Regla de la Tupla Obligatoria `(id, accountId)`
1. El API Gateway extrae el `accountId` del JWT verificado y lo inyecta como cabecera interna `X-Account-Id`.
2. Todo repositorio en `ms-profile` debe incluir el `accountId` en la cláusula de búsqueda o mutación:
   ```java
   // ✅ CORRECTO: Imposible modificar un link de otro usuario
   @Query("SELECT l FROM Link l WHERE l.id = :linkId AND l.profile.accountId = :accountId")
   Optional<Link> findByIdAndAccountId(UUID linkId, UUID accountId);
   ```
3. Si el recurso existe pero pertenece a otra cuenta, el servicio lanza `ForbiddenDomainException` respondiendo `403 Forbidden`.

---

## ⚠️ 4. Respuestas de Error Estandarizadas (RFC 9457)

- **Ofuscación de Infraestructura:** PROHIBIDO retornar nombres de tablas, esquemas (`profile_core`), motores de base de datos o volcados de trazas (`stacktrace`) al cliente.
- **Formato Problem Details:** Todo error sigue el estándar RFC 9457 (que deroga formalmente a RFC 7807) con un identificador de incidente `traceId` para auditoría interna en los logs.

---

## 🔗 Referencias Cruzadas
- [[MOC-SymbioLink]]
- [[Catalogo-Contratos-Endpoints-REST]]
- [[Especificacion-DDL-Bases-de-Datos]]
- [[00-constitucion-arquitecto]]
