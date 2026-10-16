---
title: "Área: Arquitectura Orientada a Microservicios y DDD"
type: concept
status: permanent
tags:
  - architecture/microservices
  - architecture/ddd
  - principles/clean-architecture
aliases:
  - "DDD & Microservices Architecture"
  - "Topología SOA"
date: 2026-10-16
updated: 2026-10-16
related:
  - "[[MOC-SymbioLink]]"
  - "[[00-constitucion-arquitecto]]"
  - "[[02-java-spring-ddd-hexagonal]]"
  - "[[03-python-django-clean]]"
  - "[[04-node-nestjs-gateway-eda]]"
---

# 🏛️ Área: Arquitectura Orientada a Microservicios y DDD (SymbioLink)

La arquitectura de **SymbioLink** se rige por los principios de **Domain-Driven Design (DDD)** y **Arquitectura Hexagonal (Puertos y Adaptadores)**, dividiendo la plataforma en Bounded Contexts independientes con alta cohesión y bajo acoplamiento.

---

## 🧭 Mapa de Bounded Contexts y Clasificación DDD

```mermaid
graph TD
    Client[web-client Angular SSR/CSR] --> Gateway[api-gateway NestJS Proxy]
    
    subgraph CoreDomain [Core Domain: Máximo Valor de Negocio]
        MSProfile[ms-profile Java Spring Boot]
    end

    subgraph GenericDomain [Generic Domain: Soporte Reutilizable]
        MSIdentity[ms-identity Java Spring Boot]
        MSMedia[ms-media Python Django / MinIO]
    end

    subgraph SupportingDomain [Supporting Domain: Complementario]
        MSPlan[ms-plan Python Django Clean]
        MSTemplate[ms-template NestJS MongoDB]
        MSAnalytics[ms-analytics NestJS PostgreSQL]
    end

    Gateway --> MSIdentity
    Gateway --> MSProfile
    Gateway --> MSPlan
    Gateway --> MSTemplate
    Gateway --> MSAnalytics
    Gateway --> MSMedia
```

---

## 🧩 Patrones GoF y Arquitectónicos Aplicados por Servicio

1. **`ms-profile` (Java 21):**
   - **Composite Pattern:** Modela el árbol polimórfico de bloques de contenido y enlaces.
   - **State Pattern:** Transiciones del perfil (`PENDING` -> `ACTIVE` -> `SUSPENDED`).
   - **Optimistic Concurrency Control:** `@Version BIGINT` en perfiles.
   - **Pessimistic Locking:** `SELECT ... FOR UPDATE` al verificar `max_profiles`.
2. **`ms-identity` (Java 21):**
   - **Factory Method:** Creación determinista de cuentas y hashes criptográficos.
   - **Transactional Outbox:** Publicación atómica de eventos en `identity_infra.outbox_messages`.
3. **`ms-plan` (Python 3.12):**
   - **Strategy & Observer:** Certificación de cuotas del usuario y cálculo dinámico de derechos.
4. **`ms-template` (NestJS):**
   - **Prototype & Builder:** Clonación y ensamblado de árboles BSON de Design Tokens.
5. **`ms-analytics` (NestJS):**
   - **CQRS:** Separación entre el flujo de escritura asíncrono (`analytics_raw`) y las consultas de lectura agregada (`analytics_cqrs` rollups).
6. **`ms-media` (Python 3.12):**
   - **Adapter & Facade:** Detección de magic numbers (`python-magic`), hashing SHA-256 y canalización WebP con Pillow hacia MinIO S3.

---

## 🔗 Referencias Cruzadas
- [[MOC-SymbioLink]]
- [[Seguridad-Zero-Trust-y-Anti-IDOR]]
- [[Mensajeria-Event-Driven-RabbitMQ]]
- [[Persistencia-Multi-Schema-SQL-NoSQL]]
