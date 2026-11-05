---
title: "ADR-005: Gateway con Redis fail-closed y conexión a Layerbase"
type: adr
status: accepted
tags:
  - architecture/gateway
  - security/zero-trust
  - infra/redis
aliases:
  - "ADR-005"
date: 2026-11-04
updated: 2026-11-04
related:
  - "[[MOC-SymbioLink]]"
  - "[[ADR-001-Perimetro-Docker-Zero-Trust-y-Storage-S3]]"
  - "[[ADR-004-Gestion-Variables-Entorno-Microservicios]]"
  - "[[Sprint-00-infraestructura-zero-trust-gateway]]"
  - "[[04-node-nestjs-gateway-eda]]"
---

# ADR-005: Gateway con Redis fail-closed y conexión a Layerbase

> [!IMPORTANT]
> El API Gateway **depende de Redis** para limitar la tasa y consultar la lista negra de `jti`. Si Redis no responde, el Gateway rechaza con `503` (RFC 9457) en ~1 s; no deja pasar tráfico sin contar ni sin comprobar revocaciones.

## Contexto
Al probar el Gateway con Redis detenido o dormido (`docker stop` / `docker pause`) con los valores por defecto de `ioredis`, cada petición esperaba entre 30 s y un tiempo indefinido, incluido el login. Además, un JWT RS256 firmado sin `exp` se aceptaba y nunca caducaba, y el contador de ventana fija usaba `INCR` y `EXPIRE` por separado (una caída entre ambos dejaba una IP bloqueada para siempre). Contra el Redis real de Layerbase aparecieron dos hechos más: el proxy corta la conexión TLS si el cliente no envía el SNI, y el handshake perezoso de la primera petición superaba el timeout.

## Decisión
1. **Fail-closed** en el rate limiter y en la lista negra de `jti`: `503 Service Unavailable` con `ProblemDetails` (RFC 9457) en ~1 s (1 reintento y 1 s de timeout por comando).
2. `GET /health` es público y queda fuera del limiter y del JWT: es solo *liveness*, no depende de Redis, para que un probe no reinicie el Gateway en bucle cuando Redis cae.
3. Contador atómico: `MULTI` con `INCR` + `EXPIRE key seconds NX` + `TTL` (requiere Redis >= 7.0). El `NX` no pisa un TTL ya existente y autocorrige claves sin TTL.
4. El JWT exige el claim `exp` (`requiredClaims: [exp]`).
5. Layerbase: `rediss://` con **SNI explícito** (`tls.servername` = host). El cliente se conecta **al arrancar**; si esa primera conexión falla no es fatal: el Gateway arranca, responde 503 y `ioredis` sigue reconectando.

## Consecuencias
**Positivas**
- Ninguna petición queda colgada; el comportamiento ante la caída de Redis es predecible y medible.
- Un token no puede saltarse la revocación porque Redis esté caído.

**Negativas**
- Redis es una dependencia dura: si cae, todo responde 503 salvo `/health`. Conviene alta disponibilidad y una alerta sobre `WARN [Redis]` en el log.
- Cada petición privada hace dos viajes a Redis (limiter y blacklist). Contra Layerbase (~180 ms de ida y vuelta) son ~365 ms por petición. Se asume como caso óptimo: en producción Redis irá cerca del Gateway.

## Verificación
- Layerbase Redis **7.2.15** (TCP y REST); `EXPIRE ... NX` comprobado: primer golpe `[1,1,5]`, segundo `[2,0,5]`.
- Prueba de punta a punta contra Layerbase con el Gateway compilado: `/health` 200, ruta privada sin token 401, token válido 200 con `X-Account-Id` y `X-User-Role` sanitizados, `jti` revocado 401, petición 61 con 429 y `Retry-After`.
- Gateway: 89 pruebas unitarias y 21 e2e; SonarQube Community 26.10 en Rating A (ver [[Sprint-00-infraestructura-zero-trust-gateway]], subtarea 4.2.1).

## Navegación
[[MOC-SymbioLink]] · [[ADR-001-Perimetro-Docker-Zero-Trust-y-Storage-S3]] · [[ADR-004-Gestion-Variables-Entorno-Microservicios]] · [[Sprint-00-infraestructura-zero-trust-gateway]]
