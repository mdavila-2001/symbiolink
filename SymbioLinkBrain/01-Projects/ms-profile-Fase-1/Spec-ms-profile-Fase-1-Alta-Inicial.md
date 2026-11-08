---
title: "Spec: Alta Inicial de Perfil en ms-profile (Fase 1)"
type: spec
status: accepted
tags:
  - project/sprint-01
  - project/fase-1
  - service/ms-profile
  - sdd/spec
aliases:
  - "Spec ms-profile Fase 1"
date: 2026-11-06
updated: 2026-11-06
owner: "Sebastián"
related:
  - "[[Sprint-01-identidad-planes-diseno-componentes]]"
  - "[[Fase-1-Registro-y-Alta-Identity]]"
  - "[[Plan-ms-profile-Fase-1-Alta-Inicial]]"
  - "[[Tareas-ms-profile-Fase-1-Alta-Inicial]]"
  - "[[ADR-013-ms-profile-Identidad-por-Cabecera-y-Cuota-No-Lista]]"
  - "[[MOC-SymbioLink]]"
---

# 📄 Spec: Alta Inicial de Perfil en `ms-profile` (Fase 1)

> [!NOTE]
> Artefacto **Spec-Driven Development** (`/specify` de spec-kit). Describe **qué** y **por qué**; el **cómo** vive en [[Plan-ms-profile-Fase-1-Alta-Inicial]] y el desglose en [[Tareas-ms-profile-Fase-1-Alta-Inicial]]. Corresponde a la **Tarea 2.3 (Sebastián)** del [[Sprint-01-identidad-planes-diseno-componentes]], parte backend de `US-05 (Fase 1)`.

## 🎯 Objetivo
Que una cuenta recién registrada reciba su cuota de plan `BASICO` en `ms-profile`, pueda crear su primer perfil sin poder pasarse de la cuota (ni con peticiones simultáneas) y reclame su `@username`, dejando el perfil `ACTIVE`. Todo sin que una cuenta pueda leer o tocar perfiles ajenos.

## 👤 Historias de usuario

### HU-P1: Proyección de cuotas al registrarse (P1)
**Como** sistema **quiero** consumir `identity.user.registered` desde `profile.user-registered.queue` **para** que cada cuenta nueva tenga su proyección de derechos `BASICO` (`max_profiles = 1`, `max_active_links = 5`).

- **AC-P1.1** *Given* un `UserRegisteredIntegrationEvent` válido (ver [[Catalogo-Eventos-AMQP-RabbitMQ]]) *When* llega a la cola *Then* existe una fila en `profile_core.entitlements_projections` con `tier = BASICO`, `max_profiles = 1`, `max_active_links = 5` y el `eventId` queda en `profile_infra.inbox_events`, en la misma transacción.
- **AC-P1.2** *Given* el mismo `eventId` entregado dos veces *When* se procesa la segunda *Then* no se crea nada nuevo y el mensaje se confirma (ack).
- **AC-P1.3** *Given* un mensaje con JSON inválido o sin `accountId` *When* se procesa *Then* se rechaza sin reencolar y termina en `symbiolink.dead-letter.queue`.
- **AC-P1.4** *Given* la base de datos no responde *When* se procesa *Then* se reintenta (máx. 3) y, si sigue fallando, va a la DLQ; nunca un bucle infinito.

### HU-P2: Crear perfil respetando la cuota (P1)
**Como** usuario autenticado **quiero** `POST /api/v1/profiles` **para** tener un perfil en estado `PENDING` sobre el que reclamar mi `@username`.

- **AC-P2.1** *Given* una cuenta con proyección `max_profiles = 1` y 0 perfiles *When* crea un perfil *Then* `201 Created`, cabecera `Location: /api/v1/profiles/{id}` y cuerpo `{ id, status: "PENDING", displayName, username: null }`.
- **AC-P2.2** *Given* la cuenta ya tiene 1 perfil *When* crea otro *Then* `403` RFC 9457 con `code = ERR_PROFILE_QUOTA_403` (contrato de [[Catalogo-Contratos-Endpoints-REST]]).
- **AC-P2.3** *Given* dos peticiones simultáneas de la misma cuenta con 0 perfiles y `max_profiles = 1` *When* llegan a la vez *Then* exactamente una responde `201` y la otra `403`; en BD queda 1 perfil.
- **AC-P2.4** *Given* la cuenta todavía no tiene proyección (el evento aún no llegó) *When* crea un perfil *Then* `409` RFC 9457 `ERR_ENTITLEMENTS_NOT_READY_409` con `Retry-After` (ver [[ADR-013-ms-profile-Identidad-por-Cabecera-y-Cuota-No-Lista]]).
- **AC-P2.5** *Given* un `displayName` opcional de más de 128 caracteres *When* crea *Then* `422` RFC 9457.

### HU-P3: Reclamar `@username` (P1)
**Como** dueño de un perfil `PENDING` **quiero** `POST /api/v1/profiles/{id}/claim-username` **para** publicar mi slug único y activar el perfil.

- **AC-P3.1** *Given* un perfil `PENDING` propio y un username libre y válido *When* lo reclama *Then* `200 OK`, `status = ACTIVE` y el username guardado en minúsculas.
- **AC-P3.2** *Given* un username ya usado por otro perfil (incluida la carrera de dos reclamos simultáneos) *When* lo reclama *Then* `409` `ERR_USERNAME_TAKEN_409`.
- **AC-P3.3** *Given* un username que no cumple `^[a-z0-9_-]{3,30}$` tras `trim` + minúsculas *When* lo reclama *Then* `422` `ERR_USERNAME_INVALID_422`.
- **AC-P3.4** *Given* un perfil que pertenece a **otra** cuenta, o un `id` inexistente *When* lo reclama *Then* `403` `ERR_PROFILE_ACCESS_DENIED_403`, con la misma respuesta en ambos casos (no se filtra si el id existe). Anti-IDOR `(id, accountId)`.
- **AC-P3.5** *Given* un perfil ya `ACTIVE` o `SUSPENDED` *When* reclama *Then* `409` `ERR_INVALID_STATE_409` (cambiar el username es `PATCH .../username`, Fase 2).

### HU-P4: Identidad confiable desde el Gateway (habilitador)
**Como** `ms-profile` **quiero** obtener la cuenta desde `X-Account-Id` inyectada por el API Gateway **para** aplicar anti-IDOR sin revalidar el JWT.

- **AC-P4.1** *Given* una petición sin `X-Account-Id` o con un valor que no es UUID *When* llega a `/api/v1/profiles/**` *Then* `401` RFC 9457 `ERR_UNAUTHENTICATED_401`.
- **AC-P4.2** *Given* `GET /actuator/health` *When* llega sin cabeceras *Then* responde (probe de liveness).

## 📏 Requisitos no funcionales
- Hexagonal de 4 capas y dominio sin Spring/JPA ([[02-java-spring-ddd-hexagonal]]); funciones ≤ 20 líneas, ≤ 3 parámetros, complejidad cognitiva ≤ 8, sin `null` en dominio (`Optional`).
- Errores siempre `application/problem+json` (RFC 9457) con `type`, `title`, `status`, `detail`, `instance`, `code`.
- Runtime con el rol `profile_app_user` (solo DML, [[ADR-003-Rol-DML-de-Aplicacion-y-Nomenclatura-BD]]); `ms-profile` no crea ni altera tablas ni topología AMQP.
- SonarQube Rating A y 0 warnings.

## 🚫 Fuera de alcance (Fase 1)
- Emitir `profile.created` por Outbox y su relay (lo consume `ms-analytics`; queda para una historia posterior).
- Consumers de `profile.user-moderation.queue`, `profile.entitlements-changed.queue` y `profile.template-policy.queue`.
- `GET` de perfiles, edición de detalles, enlaces, bloques y consulta pública SSR.
- Cambios en `symbiolink-api-gateway` (ya enruta `/api/v1/profiles/**` y exige JWT) y en el DDL de `infra/database/migrations/`.

## ❓ Aclaraciones resueltas (`/clarify`, 2026-11-06)
| Pregunta | Decisión del Product Owner |
| :--- | :--- |
| Paquete raíz Java | Se mantiene `org.mdavila2001.symbiolinkmsprofile`; capas hexagonales debajo. |
| Autenticación | Confiar en `X-Account-Id` del Gateway con un filtro de Spring Security (puerto 8082 solo en red interna). |
| Cuota aún no proyectada | `409 ERR_ENTITLEMENTS_NOT_READY_409` + `Retry-After`; la proyección solo la escribe el consumer. |
| Alcance extra | Testcontainers (PostgreSQL + RabbitMQ) para integración. Sin Outbox `profile.created`. |

## 🔗 Navegación
- [[Plan-ms-profile-Fase-1-Alta-Inicial]] · [[Tareas-ms-profile-Fase-1-Alta-Inicial]] · [[Sprint-01-identidad-planes-diseno-componentes]] · [[Fase-1-Registro-y-Alta-Identity]] · [[Product-Backlog]] · [[MOC-SymbioLink]]
