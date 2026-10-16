---
title: "Fase 0: Infraestructura Zero-Trust, Broker AMQP y Perímetro Local"
type: project
status: active
tags:
  - project/fase-0
  - infra/docker
  - infra/rabbitmq
  - infra/redis
aliases:
  - "Fase 0"
  - "Cimiento 1 Infraestructura"
date: 2026-10-16
updated: 2026-10-16
related:
  - "[[MOC-SymbioLink]]"
  - "[[Catalogo-Eventos-AMQP-RabbitMQ]]"
  - "[[Especificacion-DDL-Bases-de-Datos]]"
---

# 🏗️ Fase 0: Infraestructura Zero-Trust, Broker AMQP y Perímetro Local

La **Fase 0** constituye el terreno y cimiento compartido para levantar la plataforma SymbioLink sin dependencias propietarias de proveedores cloud específicos.

---

## 🎯 Objetivos y Entregables

1. **Docker Compose Perimetral (`infra/docker/docker-compose.yml`):**
   - Configuración de red aislada `internal-tier`.
   - Únicamente `api-gateway` y `frontend-ssr` tienen `ports:` expuestos al host.
   - Microservicios internos, RabbitMQ, Redis y MinIO con directiva `expose:`.
2. **Topología Declarativa de RabbitMQ (`definitions.json`):**
   - VHost `/symbiolink`, Topic Exchange `symbiolink.events.topic` y Dead-Letter Exchange `symbiolink.events.dlx`.
   - Declaración de las 8 colas y sus routing keys exactas.
3. **Almacenamiento de Objetos MinIO (`init-buckets.sh`):**
   - Script idempotente que inicializa el bucket `symbiolink-media` y políticas de lectura pública.
4. **Ejecución de DDLs de Base de Datos:**
   - Aplicar los 5 scripts SQL en NeonDB PostgreSQL.
   - Ejecutar la creación de colecciones e índices `$jsonSchema` en MongoDB Atlas.

---

## 🔗 Referencias Cruzadas
- [[MOC-SymbioLink]]
- [[Catalogo-Eventos-AMQP-RabbitMQ]]
- [[Especificacion-DDL-Bases-de-Datos]]
- [[Seguridad-Zero-Trust-y-Anti-IDOR]]
