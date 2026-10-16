---
title: "Área: Mensajería Asíncrona y Event-Driven con RabbitMQ"
type: concept
status: permanent
tags:
  - architecture/eda
  - messaging/rabbitmq
  - patterns/outbox-inbox
aliases:
  - "Event-Driven Messaging"
  - "RabbitMQ Architecture"
date: 2026-10-16
updated: 2026-10-16
related:
  - "[[MOC-SymbioLink]]"
  - "[[Catalogo-Eventos-AMQP-RabbitMQ]]"
  - "[[04-node-nestjs-gateway-eda]]"
---

# 🐇 Área: Mensajería Asíncrona y Event-Driven con RabbitMQ (SymbioLink)

Para garantizar consistencia eventual, desacoplamiento temporal y alta disponibilidad, la comunicación entre microservicios se efectúa mediante eventos asíncronos en **RabbitMQ 3.13+**.

---

## 📦 1. Patrón Transactional Outbox (Garantía At-Least-Once)

> [!WARNING]
> Emitir un evento a RabbitMQ directamente dentro de un caso de uso transaccional genera un problema de dos fases (*dual-write problem*): si la base de datos confirma pero el broker falla, el evento se pierde; si el broker recibe el evento pero la base de datos hace rollback, el sistema emite eventos fantasma.

### Protocolo de Implementación Outbox:
1. Dentro de la misma transacción de base de datos (`@Transactional` / `session.withTransaction`), se persiste el estado de negocio y se inserta una fila en `*_infra.outbox_messages`.
2. Un proceso independiente (**Outbox Relay Worker** o Change Data Capture) consulta periódicamente los mensajes con `published_at IS NULL`.
3. El worker publica el mensaje en el exchange `symbiolink.events.topic` y, tras recibir el ACK del broker, marca `published_at = CURRENT_TIMESTAMP`.

---

## 📥 2. Patrón Idempotent Inbox (Consumo Exactamente Una Vez)

Dado que RabbitMQ garantiza entrega *al menos una vez* (*at-least-once*), los consumidores pueden recibir mensajes duplicados ante reconexiones de red.
- Todo consumidor verifica si el `eventId` ya existe en su tabla local `*_infra.inbox_events`.
- Si el `eventId` ya fue procesado, se descarta inmediatamente el procesamiento del negocio y se envía el ACK al broker.

---

## 💀 3. Resiliencia y Dead-Letter Exchange (DLX)

- Todas las colas se configuran con el argumento `x-dead-letter-exchange: symbiolink.events.dlx`.
- Si un mensaje supera el límite máximo de reintentos (ej. fallo no recuperable de deserialización o error de dominio grave), RabbitMQ lo desvía hacia `symbiolink.dead-letter.queue` para inspección de soporte sin detener el flujo de la cola principal.

---

## 🔗 Referencias Cruzadas
- [[MOC-SymbioLink]]
- [[Catalogo-Eventos-AMQP-RabbitMQ]]
- [[Persistencia-Multi-Schema-SQL-NoSQL]]
- [[04-node-nestjs-gateway-eda]]
