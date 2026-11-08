# SymbioLink — `symbiolink-ms-template`

Microservicio de catálogo de temas visuales, **Design Tokens** y gobierno administrativo de plantillas para **SymbioLink**, construido con **NestJS 12**, **TypeScript 6**, **Mongoose 8** (`symbiolink_template_db`) y **Transactional Outbox** hacia **RabbitMQ** (`symbiolink.events.topic`).

---

## 1. Arquitectura Hexagonal / Clean Architecture (`src/`)

```text
src/
├── config/                  # Configuración tipada desde variables de entorno (PORT=3001)
├── common/                  # Filtro global RFC 9457 (application/problem+json)
├── domain/                  # Cero dependencias de @nestjs/*, mongoose ni amqplib
│   ├── exceptions/          # Jerarquía TemplateDomainException
│   ├── models/              # Aggregate Root Template, TemplateId, HexColor, DesignTokensBuilder, OutboxEvent
│   └── ports/               # TemplateRepository, OutboxRepository, TemplateUnitOfWork, EventPublisher
├── application/             # Casos de uso puros orquestando dominio y puertos
│   ├── dto/                 # Comandos, queries y TemplateViewDto (compatible con ThemeTemplate en Angular)
│   └── use-cases/           # ListTemplates, GetTemplateByCode, CreateTemplate, PublishTemplate, DeactivateTemplate, RelayOutboxEvents
├── infrastructure/          # Adaptadores técnicos (Mongoose + RabbitMQ AMQP)
│   ├── persistence/         # Schemas Mongoose, Mapper (undefined <-> null), Repositorios y MongoUnitOfWorkAdapter
│   └── messaging/           # RabbitMqEventPublisherAdapter y OutboxRelayService
└── presentation/            # Controladores HTTP REST y AdminRoleGuard
    ├── controllers/         # TemplateController (público) y AdminTemplateController (ROLE_ADMIN)
    └── guards/              # Validación X-Account-Id (UUID) y X-User-Role: ROLE_ADMIN
```

---

## 2. Endpoints HTTP Expuestos

| Método | Ruta | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Público | Healthcheck de infraestructura (`{ "status": "up" }`). |
| `GET` | `/api/v1/templates` | Público | Lista el catálogo de plantillas activas (`?category=MINIMAL\|DARK\|CREATOR\|PROFESSIONAL\|ALL&isPremium=true\|false`). |
| `GET` | `/api/v1/templates/:code` | Público | Obtiene el detalle y `DesignTokens` de una plantilla activa por su slug (`_id`). |
| `POST` | `/api/v1/admin/templates` | `ROLE_ADMIN` | Crea una nueva plantilla en borrador (`active: false`, `version: 1`) directamente o clonando `prototypeId` (**Patrón Prototype**). |
| `PATCH` | `/api/v1/admin/templates/:id/publish` | `ROLE_ADMIN` | Publica la plantilla (`active: true`), acepta `{ "isPremium"?: boolean }` y registra `template.policy.changed` en `template_outbox` **solo si cambia `isPremium`**. |
| `PATCH` | `/api/v1/admin/templates/:id/deactivate` | `ROLE_ADMIN` | Desactiva una plantilla (`active: false`), rechaza desactivar `minimal` (`409 Conflict`) y registra `template.deactivated` en `template_outbox`. |

---

## 3. Eventos Transactional Outbox (`symbiolink.events.topic`)

1. **`template.policy.changed`**:
   - Se registra en `template_outbox` dentro de la misma transacción MongoDB únicamente cuando `PublishTemplate` modifica efectivamente el flag `isPremium`.
   - Payload: `{ templateId, isPremium, active, version }`.
2. **`template.deactivated`**:
   - Se registra en `template_outbox` dentro de la misma transacción MongoDB cuando `DeactivateTemplate` pasa una plantilla activa a `active: false`.
   - Payload: `{ templateId, fallbackThemeId: "minimal" }` (entrega al menos una vez; idempotencia garantizada por `eventId` en `uk_outbox_event_id` y en la tabla `inbox_events` del consumidor).

---

## 4. Comandos de Desarrollo y Verificación

```bash
# Pruebas unitarias y de arquitectura (Vitest)
npm --prefix apps/symbiolink-ms-template run test

# Pruebas E2E HTTP y RFC 9457
npm --prefix apps/symbiolink-ms-template run test:e2e

# Cobertura de pruebas (unit + lcov)
npm --prefix apps/symbiolink-ms-template run test:cov

# Linter estricto (Oxlint --type-aware, 0 warnings)
npm --prefix apps/symbiolink-ms-template run lint

# Build de producción (NestJS / TypeScript)
npm --prefix apps/symbiolink-ms-template run build
```
