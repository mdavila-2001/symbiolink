---
title: "ADR-002: Topología AMQP declarativa y usuarios de desarrollo"
type: adr
status: accepted
tags:
  - messaging/rabbitmq
  - security/least-privilege
aliases:
  - "ADR-002"
date: 2026-10-20
updated: 2026-10-20
related:
  - "[[MOC-SymbioLink]]"
  - "[[Sprint-00-infraestructura-zero-trust-gateway]]"
  - "[[Fase-0-Infraestructura-Zero-Trust]]"
---

# ADR-002: Topología AMQP declarativa y usuarios de desarrollo

> [!IMPORTANT]
> Con `load_definitions` configurado, RabbitMQ no crea el vhost `/` ni el usuario `guest`. Existe solo lo que declara `infra/rabbitmq/definitions.json`.

## Decisión
- **Topología:** vhost `/symbiolink`, exchange `symbiolink.events.topic` (topic) y `symbiolink.events.dlx` (fanout), ambos durables. Las 8 colas de [[Catalogo-Eventos-AMQP-RabbitMQ]] son `classic`, durables y con `x-dead-letter-exchange`.
- **DLQ sin ciclo:** `symbiolink.dead-letter.queue` se enlaza al DLX con routing key vacía y no declara `x-dead-letter-exchange`.
- **Usuarios de solo desarrollo:** `symbiolink_svc` (sin tags) y `symbiolink_admin` (`administrator`, solo para la API de management y la UI dentro de la red). Las contraseñas de ejemplo están en `.env.example`; el JSON guarda únicamente sus hashes SHA-256 con sal. Producción regenera las definiciones desde secretos.
- **Permisos de `symbiolink_svc`:** `configure` y `write` acotados a los nombres fijos de la topología y `read` a colas y al exchange topic. Los clientes pueden volver a declarar idénticamente (Spring AMQP y NestJS lo hacen por defecto) pero no crear recursos nuevos.

## Verificación
`rabbitmqctl list_*` y la API HTTP dentro de la red (usar `127.0.0.1`, no `localhost`) devuelven 9 colas, 8 con DLX, 2 exchanges y 11 bindings. El usuario de servicio recibe 401 en la API de management, como se espera.

## Navegación
[[MOC-SymbioLink]] · [[Mensajeria-Event-Driven-RabbitMQ]] · [[Catalogo-Eventos-AMQP-RabbitMQ]] · [[ADR-001-Perimetro-Docker-Zero-Trust-y-Storage-S3]]
