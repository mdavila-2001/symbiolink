---
title: "Reporte de estudio: avance, análisis técnico y lógica de negocio de SymbioLink"
type: project
status: completed
tags:
  - project/reporte
  - project/estudio
  - arquitectura
  - negocio
aliases:
  - "Reporte de estudio"
  - "Análisis técnico y de negocio"
date: 2026-11-26
related:
  - "[[MOC-SymbioLink]]"
  - "[[Avance-Proyecto-01-Plataforma-Enlaces-Personales]]"
  - "[[Product-Backlog]]"
  - "[[ADR-016-ms-payments-Servicio-Aparte-Checkout-Alojado-y-Webhook]]"
  - "[[ADR-017-Revocacion-de-Sesiones-por-Cuenta-en-Redis]]"
  - "[[ADR-018-Plan-ULTRA-Disenos-Propios-Catalogo-de-Fuentes-y-Bloqueo-de-Tarjetas]]"
  - "[[Catalogo-Contratos-Endpoints-REST]]"
  - "[[Catalogo-Eventos-AMQP-RabbitMQ]]"
---

# Reporte de estudio: SymbioLink

> [!NOTE] Cómo usar este documento
> Está pensado para estudiar. Va de lo general a lo particular: qué es el producto, cómo se parte en servicios, qué reglas de negocio gobiernan el dinero y los planes, cómo se comunican los servicios, qué se verificó y qué no. Al final hay preguntas de repaso con su respuesta. Todo lo que afirma está respaldado por el código o por una nota del vault; donde algo no se pudo comprobar, lo dice.

---

## 1. Resumen ejecutivo

SymbioLink es una plataforma de **enlaces personales y presencia digital** (tipo "link in bio"). Una persona se registra, reclama un `@usuario`, arma su página pública con enlaces, redes sociales y bloques de contenido, elige un diseño, y mide visitas y clics. Hay **tres niveles de acceso** (`BASICO`, `PRO`, `ULTRA`) que limitan cuánto puede crear y qué funciones tiene, y una **consola de administración** para moderar cuentas, diseños y límites.

| Indicador | Valor |
| :--- | :--- |
| Funcionalidades del enunciado | **13 / 13** |
| Criterios técnicos obligatorios | **6 / 6** |
| Servicios (5 principales + 4 complementarios) | **9 / 9** |
| Sprints cerrados | `00` a `05` (115 puntos) |
| Lenguajes | Java 27, Python 3.12, TypeScript (NestJS y Angular 22) |

Lo que distingue al proyecto: no es una aplicación con un solo backend, sino un **sistema distribuido orientado a eventos** donde cada servicio es dueño de sus datos y se enteran unos de otros por mensajes, no por consultas directas a la base del vecino.

---

## 2. El producto desde el negocio

### 2.1. Quién es quién
- **Visitante anónimo:** ve la página pública `/:username` sin iniciar sesión. Si el perfil no existe ve un `404`; si está suspendido ve un `410` ("ya no se encuentra disponible") y el buscador no lo indexa.
- **Creador:** administra su perfil en `/dashboard`.
- **Administrador (`ROLE_ADMIN`):** entra a `/admin` para moderar.

### 2.2. Los tres niveles (regla de negocio central)

Los números salen de `ms-plan` (`plans/domain/strategies/`) y de [[ADR-018-Plan-ULTRA-Disenos-Propios-Catalogo-de-Fuentes-y-Bloqueo-de-Tarjetas]].

| Capacidad | `BASICO` ($0) | `PRO` ($9.99/mes) | `ULTRA` ($29.99/mes) |
| :--- | :---: | :---: | :---: |
| Perfiles por cuenta | 1 | 10 | 20 |
| Enlaces activos | 5 | ilimitados | ilimitados |
| Diseños propios (Canva) | 0 | 1 | 5 |
| Plantillas premium | no | sí | sí |
| Ocultar la marca SymbioLink | no | sí | sí |
| Enlaces programados | no | sí | sí |
| Analítica avanzada (más de 7 días) | no | sí | sí |

> [!IMPORTANT] Los límites no están escritos a fuego en la base
> El administrador puede cambiar los topes de cada nivel desde la consola (`PATCH /api/v1/admin/plans/:tier/limits`). `-1` significa ilimitado. Al cambiarlos, `ms-plan` avisa por evento a los demás servicios.

### 2.3. El ciclo de vida de una suscripción (la parte que más se pregunta)

Reglas cerradas por el Product Owner (ver [[ADR-016-ms-payments-Servicio-Aparte-Checkout-Alojado-y-Webhook]]):

1. **Solo se vende mensual.** Un pago cubre un **mes calendario** (pagar el 31 de enero cubre hasta el 28 o 29 de febrero).
2. **El vencimiento no necesita un fallo de cobro.** Si llega el fin del mes pagado sin pago nuevo, la cuenta pasa a `PAST_DUE` y **conserva sus derechos**.
3. **Gracia de 7 días.** Pasados los 7 días sin pagar, baja a `BASICO` y se aplica la **cascada de downgrade** (se desactivan los diseños propios y enlaces que sobran, se quitan funciones premium).
4. **Renovar durante la gracia** es un checkout normal: vuelve a `ACTIVE` con un mes nuevo contado desde el pago.
5. **Un cobro fallido con el mes aún vigente no cambia nada**: ya pagó ese mes.
6. **Cancelar no devuelve dinero**: la cuenta conserva lo pagado hasta fin de ciclo y después baja a `BASICO`.
7. **Reembolso**: dentro de la ventana de 48 horas se devuelve el 100 %; después, se descuenta de forma prorrateada el tiempo usado y la cuenta vuelve a `BASICO`.
8. **Un pago paga un solo mes**: si el mismo `payment.succeeded` llega dos veces, la segunda se ignora.
9. **El administrador también está sujeto al ciclo**: un plan asignado a mano cubre un mes y vence igual. No existe un plan asignado "para siempre".

```mermaid
stateDiagram-v2
    [*] --> BASICO_ACTIVE: alta de la cuenta
    BASICO_ACTIVE --> PAGO_ACTIVE: pago exitoso (un mes)
    PAGO_ACTIVE --> PAGO_ACTIVE: renovación o cancelación (marca cancel_at_period_end)
    PAGO_ACTIVE --> PAST_DUE: llega el fin del mes sin nuevo pago
    PAST_DUE --> PAGO_ACTIVE: renueva dentro de los 7 días
    PAST_DUE --> BASICO_ACTIVE: pasan 7 días sin pagar (cascada)
    PAGO_ACTIVE --> BASICO_ACTIVE: fin de ciclo con cancelación marcada (cascada)
    PAGO_ACTIVE --> BASICO_ACTIVE: reembolso aprobado (cascada)
```

> [!NOTE] Detalle que conviene saber
> `PAGO_ACTIVE` es una abreviatura del diagrama: significa nivel `PRO` o `ULTRA` con estado `ACTIVE`. Cancelar **no** cambia el estado: pone la marca `cancel_at_period_end` y la cuenta sigue `ACTIVE` con sus derechos hasta que cierra el ciclo. En el código (`Subscription._downgrade_to_basic`), toda baja termina en nivel `BASICO` con estado `ACTIVE`. Los valores `CANCELED` y `EXPIRED` siguen existiendo en el enum y en la restricción de la base, pero los flujos actuales no terminan en ellos.

> [!NOTE] Sobre el pago real
> El enunciado dice que no habrá cobro real. Por eso `ms-payment` usa una **pasarela simulada**. Existe para demostrar ingeniería de eventos (máquina de estados, idempotencia, webhooks firmados), no para mover dinero.

---

## 3. Arquitectura técnica

### 3.1. Mapa de servicios

| Servicio | Tecnología | Dueño de | Datos |
| :--- | :--- | :--- | :--- |
| `web-client` | Angular 22 (SSR + CSR) | La interfaz | — |
| `api-gateway` | NestJS | El perímetro: JWT, CORS, límites de tasa | Redis |
| `ms-identity` | Java + Spring Boot | Cuentas, sesiones, moderación | Postgres `identity_core` |
| `ms-profile` | Java + Spring Boot | Perfiles, enlaces, bloques, políticas de plantilla | Postgres `profile_core` |
| `ms-payment` | Java + Spring Boot (Gradle) | Pagos, reembolsos, tarjetas bloqueadas | Postgres `payments_core` |
| `ms-plan` | Python + Django | Suscripciones, niveles, límites | Postgres `plan_core` |
| `ms-media` | Python + Django | Imágenes | MinIO (S3) |
| `ms-template` | NestJS | Catálogo de diseños | MongoDB |
| `ms-analytics` | NestJS | Visitas, clics, resúmenes | Postgres `analytics_*` |

Regla de oro: **una base por servicio**. Ningún servicio lee la base de otro. Si `ms-profile` necesita saber qué plan tiene una cuenta, no le pregunta a `ms-plan`: mantiene una **proyección local** que se actualiza con eventos.

### 3.2. El perímetro (Zero-Trust)
- Solo el gateway (`3000`) y el cliente web (`4200`) están expuestos; el resto vive en una red interna.
- El gateway valida el JWT (RS256) y reenvía la identidad a los servicios como cabeceras (`X-Account-Id`, `X-User-Role`). Los servicios **confían en la cabecera porque nadie más puede llegar a ellos**.
- **Lista negra de sesiones en Redis**: cada token tiene un `jti`; al cerrar sesión se invalida. Al suspender una cuenta se escribe una clave por cuenta con vida de 900 s, igual a la vida máxima de un access token, así que un token emitido antes de la suspensión deja de servir de inmediato. Si Redis no responde, la operación **falla cerrada** (`503`) y se revierte la transacción: es preferible no suspender a dejar una suspensión a medias ([[ADR-017-Revocacion-de-Sesiones-por-Cuenta-en-Redis]]).
- **Anti-IDOR**: toda lectura y mutación en `ms-profile` exige el par `(id, accountId)`. Pedir el recurso de otra cuenta devuelve "no existe", no "prohibido", para no confirmar que existe.

### 3.3. Cómo se comunican: eventos con Outbox e Inbox

Problema clásico: "guardo en mi base **y** publico un evento" no es atómico. Si se cae el servicio entre ambos pasos, la base y el mundo quedan en desacuerdo.

**Solución usada en todo el proyecto:**
- **Outbox transaccional (quien publica):** el evento se escribe en una tabla de la **misma transacción** que el cambio de negocio. Un proceso aparte (*relay*) lee esa tabla y lo publica en RabbitMQ con confirmaciones. Si algo falla, reintenta; el orden se respeta.
- **Inbox idempotente (quien consume):** el consumidor anota el `eventId` que ya procesó; si el mensaje llega repetido, lo ignora. RabbitMQ garantiza "al menos una vez", así que la idempotencia es obligatoria.
- **Dead-letter queue (DLQ):** el mensaje que no se puede procesar va a una cola aparte en vez de bloquear la línea. En los runners E2E la DLQ termina en **0**.

Eventos principales: `identity.user.registered` / `suspended` / `reactivated`, `profile.created`, `payment.succeeded` / `failed` / `refunded`, `plan.entitlements.changed`, `template.policy.changed`, `template.deactivated`, `analytics.link.clicked`. Detalle en [[Catalogo-Eventos-AMQP-RabbitMQ]].

### 3.4. El flujo de pago, de punta a punta

```mermaid
sequenceDiagram
    participant U as Usuario (web-client)
    participant G as Gateway
    participant P as ms-payment
    participant R as RabbitMQ
    participant L as ms-plan
    participant F as ms-profile / ms-analytics
    U->>G: POST /payments/checkout-sessions (idempotencyKey)
    G->>P: identidad por cabecera
    P-->>U: pago PENDING + URL del checkout simulado
    U->>P: resultado del checkout (mock-outcome / webhook firmado)
    P->>P: PENDING -> SUCCEEDED + escribe payment.succeeded en el outbox (misma transacción)
    P->>R: relay publica payment.succeeded
    R->>L: consumidor con inbox idempotente
    L->>L: suscripción -> plan pagado, ACTIVE, un mes
    L->>R: plan.entitlements.changed (vía su outbox)
    R->>F: proyecciones locales de derechos
```

Consecuencia que hay que saber explicar: **consistencia eventual**. Entre que el pago se confirma y el plan cambia hay un intervalo. Por eso, al volver del checkout, la interfaz consulta `GET /plans/me` con reintentos en lugar de asumir que el cambio es instantáneo. Y por eso el "upgrade directo" quedó **deshabilitado** (`403`): si cualquiera pudiera subir a PRO sin pasar por el pago, el cobro no tendría sentido.

### 3.5. Patrones de diseño y por qué están

| Patrón | Dónde | Qué problema resuelve |
| :--- | :--- | :--- |
| **Strategy** | `ms-plan`: una estrategia por nivel | Cada nivel define sus derechos sin `if` por todo el código; agregar `ULTRA` fue añadir una clase |
| **State** | `ms-payment` (pago), `ms-profile` (perfil) | Las transiciones válidas viven en el estado; un `FAILED` no puede pasar a `SUCCEEDED` por accidente |
| **Composite** | `ms-profile`: árbol de bloques | Tratar igual un bloque simple y un grupo (`SOCIALS_GROUP`) |
| **Builder / Prototype** | `ms-template` | Construir y clonar diseños con tokens validados |
| **Outbox / Inbox** | Todos los que publican o consumen | Atomicidad de "guardar + avisar" y consumo repetido seguro |
| **CQRS** | `ms-analytics` | Escribir visitas es barato y asíncrono (`202`); leer resúmenes es barato porque ya están agregados por día |

### 3.6. Arquitectura hexagonal verificada por máquina
Cada backend separa `domain` / `application` / `infrastructure` / `presentation`, y **un test automático lo hace cumplir** (ArchUnit en Java, comprobación de importaciones en Python y Vitest en NestJS). El dominio no puede importar Spring, JPA ni Django. La regla no depende de la disciplina de nadie: si alguien la rompe, el build falla.

---

## 4. Trabajo de esta etapa

### 4.1. PR #85: registro de skills
`CLAUDE.md` y `AGENTS.md` no listaban tres skills que ya estaban en `.agents/skills/` (`ui-ux-pro-max`, `gemini-frontend-design`, `design-taste-frontend`). La propia regla del manual exige actualizar la tabla en el mismo cambio que añade la carpeta.

### 4.2. PR #86: columna "Plan actual" y etiquetas en español

**Problema de negocio:** el administrador veía el selector para asignar un plan, pero no qué plan tenía ya cada cuenta, y el selector siempre arrancaba en `PRO`. Podía "asignar" el plan que la cuenta ya tenía sin saberlo.

**Decisión técnica: lectura por lotes en vez de una llamada por fila.** El plan vive en `ms-plan` y las cuentas en `ms-identity`. Pedir el plan fila por fila habría hecho hasta 20 llamadas por página. En su lugar:
- `GET /api/v1/admin/plans/accounts?ids=a,b,c` devuelve tier y estado de hasta **100** cuentas en **una sola consulta** (`SELECT ... WHERE account_id IN (...)` con `select_related`, sin consultas N+1).
- Una cuenta sin suscripción simplemente **no aparece** (no se devuelve `null`) y la interfaz muestra "Sin plan".
- El tope de 100 sale de una constante del dominio; pasarlo o mandar un id inválido responde `422`.
- Solo `ROLE_ADMIN`: `401` sin token, `403` con usuario normal.

**Decisión de interfaz: el plan es informativo.** Si esa segunda llamada falla, la tabla de cuentas sigue funcionando; solo faltan los planes. Una pantalla de moderación no debería romperse por un dato accesorio.

**Un fallo real encontrado de paso:** el `<select>` usaba `[value]` antes de que existieran sus `<option>`, así que el valor inicial no se fijaba bien en un navegador real (en el entorno de pruebas pasaba sin que se notara). Ahora cada opción lleva `[selected]`.

**Etiquetas en español.** Los valores de la base y de los contratos **no cambian** (`ACTIVE`, `PAST_DUE`, `ROLE_ADMIN`...). Se creó un mapeador central, `core/models/status-labels.ts`, que decide qué ve la persona:

| Valor técnico | Se muestra |
| :--- | :--- |
| Cuenta `ACTIVE` / `SUSPENDED` / `PENDING_VERIFICATION` | Activa / Suspendida / Pendiente de verificación |
| Rol `ROLE_ADMIN` / `ROLE_USER` | Administrador / Usuario |
| Suscripción `PAST_DUE` / `CANCELED` / `EXPIRED` | Pago vencido / Cancelada / Expirada (los dos últimos existen en el enum, ver nota del ciclo de vida) |
| Pago `PENDING` / `SUCCEEDED` / `FAILED` / `CANCELED` / `REFUNDED` | Pendiente / Pagado / Fallido / Cancelado / Reembolsado |
| Tarjeta `BLOCKED` / `UNBLOCKED` | Bloqueada / Desbloqueada |
| Bloque `HEADER` / `MEDIA_EMBED` / `CONTACT` / `DIVIDER` | Encabezado / Contenido multimedia / Contacto / Separador |

Un valor que el backend agregue más adelante **se muestra tal cual** en lugar de desaparecer o romper. Los nombres de plan (`BASICO`, `PRO`, `ULTRA`) se dejaron como están porque son nombres de producto.

---

## 5. Qué se verificó y qué no

### 5.1. Con evidencia
| Comprobación | Resultado |
| :--- | :--- |
| `ms-plan`: `mypy --strict` | sin problemas (169 archivos) |
| `ms-plan`: pruebas unitarias | 280 en verde |
| `ms-plan`: integración con Postgres real (Testcontainers) | pasa, incluida la lectura por lotes |
| `web-client`: tsgo, build y pruebas | sin errores ni warnings; 930 / 930 |
| Stack completo en Docker (9 servicios + Postgres, Mongo, MinIO, Redis, RabbitMQ) | todos healthy |
| Endpoint nuevo por el gateway | admin `200`, id inválido `422`, usuario `403`, sin token `401` |
| Navegador real (Chromium) | la columna muestra el plan; asignar PRO a una cuenta básica actualiza la fila sin recargar; sin errores de consola |
| Runners E2E de los Sprints 01 a 05 | todos en verde; colas de RabbitMQ drenadas y DLQ en 0 |

### 5.2. Sin verificar (límites reales, no descuidos)
- **SonarQube y cobertura ≥ 80 %**: no se pueden correr en este entorno.
- **Servicios Java** (`ms-identity`, `ms-profile`, `ms-payment`): sus pruebas unitarias no corren aquí porque no hay JDK 27 instalado. Las imágenes Docker sí compilan y arrancan, y los E2E las ejercitan, pero la suite unitaria Java no se ejecutó en esta etapa.
- **Accesibilidad con herramientas automáticas**.
- **No hay CI**: GitHub Actions está deshabilitado por facturación. Toda la verificación es local y depende de que alguien la corra antes de cada PR.

---

## 6. Análisis crítico: fortalezas, riesgos y deuda

### 6.1. Fortalezas
1. **Fronteras de datos claras.** Una base por servicio y proyecciones por evento evitan el acoplamiento por base compartida.
2. **Seguridad por diseño, no por parche.** Anti-IDOR en cada consulta, fallo cerrado con Redis, tarjetas guardadas solo como huella HMAC (nunca número ni CVV), secretos sin valor por defecto (el servicio no arranca sin ellos).
3. **Reglas de arquitectura ejecutables.** Las capas se protegen con tests, no con convenciones.
4. **Idempotencia en todos los bordes**: checkout por clave, webhook por `(proveedor, evento)`, consumo por `eventId`, un `payment.succeeded` por pago.
5. **Trazabilidad.** Cada decisión relevante tiene su ADR y el vault enlaza sprint, contrato y evento.

### 6.2. Riesgos y deuda conocida (tomados de los ADR y de la revisión)
| # | Riesgo | Gravedad | Comentario |
| :-: | :--- | :--- | :--- |
| 1 | `plan.entitlements.changed` se aplica **sin mirar el orden**: un evento viejo reprocesado desde la DLQ podría desactivar diseños | Media | Ya se resolvió el mismo problema para `template.policy.changed` con versionado; falta replicarlo |
| 2 | El bloqueo de tarjetas se salta si no se manda tarjeta | Baja | Es un control de demostración, no de seguridad; si debe serlo hay que exigir tarjeta |
| 3 | No hay job de reconciliación para pagos `SUCCEEDED` sin plan aplicado | Media | El outbox con relay lo mitiga, pero si un evento se perdiera no hay red de seguridad |
| 4 | El prorrateo del reembolso usa 30 días fijos, no el largo real del mes | Baja | Incoherente con la regla de "mes calendario" |
| 5 | `payment_error_logs` se documenta como inmutable pero el rol de la aplicación puede hacer `UPDATE` | Baja | Es una promesa de auditoría que la base no hace cumplir |
| 6 | La clave de idempotencia del checkout se genera por clic | Baja | No protege contra dos pestañas |
| 7 | La tabla de cuentas hace una segunda llamada (planes) por cada página | Baja | Aceptable: una llamada por página, no por fila |
| 8 | El checkout no tiene barra lateral | Decisión pendiente | Es intencional, pero nadie lo cerró formalmente |
| 9 | `design-taste-frontend` pesa 1.631 archivos (~232 mil líneas) en el repositorio | Decisión pendiente | Está registrado, pero conviene decidir si se queda |
| 10 | Sin CI | Proceso | Cualquier regresión depende de la disciplina de correr `verify-fast` y los E2E |

### 6.3. Lectura de negocio
- El modelo de ingresos está **completo en lógica y vacío de dinero real**, que es lo que pedía el enunciado. Lo valioso es que la lógica (vencimiento, gracia, cancelación, reembolso prorrateado, cascada de downgrade) es la que tendría un producto real.
- La regla "el plan asignado por un administrador también vence" evita un agujero típico: cuentas con beneficios eternos que nadie paga y nadie recuerda.
- La separación entre **cancelar** (conservas lo pagado) y **reembolsar** (devuelves dinero y pierdes el plan) es una decisión de negocio que se refleja directamente en dos caminos de código distintos.

---

## 7. Guía de estudio

### 7.1. Preguntas de repaso

1. **¿Por qué `ms-payment` es un servicio aparte y no parte de `ms-plan`?**
   Porque aísla los secretos de la pasarela, el webhook público y un registro financiero que no debe borrarse. `ms-plan` solo es dueño de la suscripción. Se enteran por el evento `payment.succeeded`.

2. **¿Qué pasa si el servicio de pagos se cae justo después de confirmar un pago?**
   El evento ya quedó escrito en el outbox dentro de la misma transacción que el cambio de estado. Al volver, el relay lo publica. Nada se pierde ni se duplica gracias al inbox de `ms-plan`.

3. **¿Por qué no se puede subir a PRO llamando directamente al endpoint de plan?**
   Porque se deshabilitó (`403 ERR_DIRECT_UPGRADE_DISABLED_403`). El único camino es pagar; el plan cambia como consecuencia del evento, no por una petición del cliente.

4. **¿Por qué una cuenta `PAST_DUE` conserva sus derechos?**
   Es el periodo de gracia de 7 días para reintentar el pago antes de degradar. Pasado ese plazo baja a `BASICO` con cascada.

5. **¿Cómo se evita que un administrador se suspenda a sí mismo?**
   La suspensión compara actor y objetivo y responde `409 ERR_CANNOT_SUSPEND_SELF_409`.

6. **¿Qué significa "falla cerrada" en la suspensión?**
   Si Redis no responde, no se suspende y se revierte la transacción (`503`). Es mejor rechazar la operación que dejar la cuenta suspendida en la base pero con tokens aún válidos.

7. **¿Por qué la tabla de cuentas pide los planes en lote?**
   Para no hacer una llamada por fila (problema N+1). Una consulta con `IN` cubre hasta 100 cuentas.

8. **¿Qué ocurre si `ms-plan` está caído cuando el admin abre la tabla de cuentas?**
   La tabla carga igual desde `ms-identity`; la columna muestra "Sin plan" y se informa el error. El plan es informativo.

9. **¿Qué garantiza que `domain/` no dependa de Spring?**
   Un test de arquitectura (ArchUnit) que falla el build si alguien lo importa.

10. **¿Por qué un perfil suspendido responde `410` y no `404`?**
    Son situaciones distintas: `404` no existe, `410` existió y ya no está disponible. La respuesta `410` lleva `noindex` para que el buscador lo retire.

### 7.2. Ejercicios sugeridos
- Seguir en el código el recorrido de un `payment.succeeded`: desde `ms-payment` (outbox) hasta `ms-plan` (inbox) y luego `plan.entitlements.changed`.
- Provocar un downgrade y comprobar qué se desactiva (enlaces sobrantes, diseños propios).
- Escribir el test que falta para el riesgo 1: reprocesar un `plan.entitlements.changed` viejo y comprobar que no pisa uno nuevo.
- Añadir un estado nuevo a `status-labels.ts` y ver que uno desconocido se muestra tal cual.

### 7.3. Dónde mirar
| Tema | Nota o carpeta |
| :--- | :--- |
| Decisión de cobro | [[ADR-016-ms-payments-Servicio-Aparte-Checkout-Alojado-y-Webhook]] |
| Sesiones y suspensión | [[ADR-017-Revocacion-de-Sesiones-por-Cuenta-en-Redis]] |
| Nivel ULTRA, diseños propios, tarjetas | [[ADR-018-Plan-ULTRA-Disenos-Propios-Catalogo-de-Fuentes-y-Bloqueo-de-Tarjetas]] |
| Endpoints | [[Catalogo-Contratos-Endpoints-REST]] |
| Eventos | [[Catalogo-Eventos-AMQP-RabbitMQ]] |
| Cumplimiento del enunciado | [[Avance-Proyecto-01-Plataforma-Enlaces-Personales]] |
| Estrategias de nivel | `apps/symbiolink-ms-plan/plans/domain/strategies/` |
| Lectura por lotes de planes | `apps/symbiolink-ms-plan/plans/application/use_cases/list_account_plans_use_case.py` |
| Etiquetas en español | `apps/symbiolink-web-client/src/app/core/models/status-labels.ts` |

---

[[MOC-SymbioLink]]
