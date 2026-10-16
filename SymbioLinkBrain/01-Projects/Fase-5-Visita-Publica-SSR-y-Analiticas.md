---
title: "Fase 5: Visita Pública SSR, Redirección /go/:id y Analítica CQRS"
type: project
status: active
tags:
  - project/fase-5
  - frontend/ssr
  - service/ms-analytics
  - cqrs/rollups
aliases:
  - "Fase 5"
  - "SSR y Analíticas"
date: 2026-10-16
updated: 2026-10-16
related:
  - "[[MOC-SymbioLink]]"
  - "[[Estrategia-Frontend-Angular-SSR-CSR]]"
  - "[[Catalogo-Contratos-Endpoints-REST]]"
  - "[[Catalogo-Eventos-AMQP-RabbitMQ]]"
---

# 📊 Fase 5: Visita Pública SSR, Redirección /go/:id y Analítica CQRS

La **Fase 5** maneja la cara pública de alto tráfico de SymbioLink: la entrega optimizada de perfiles y la ingesta no bloqueante de millones de eventos analíticos.

---

## 🚀 1. Servicio Público de Perfiles (`GET /:username`)

- Renderizado con Angular SSR en `@angular/ssr`.
- Inyección de metadatos SEO y OpenGraph para previsualizaciones atractivas en redes de mensajería.
- Integración de baliza (Beacon) que envía un `POST /api/v1/analytics/visits` de forma asíncrona.

---

## ⚡ 2. Redirección Instantánea `/go/:linkId` (HTTP 302)

- Cuando un visitante hace clic en un enlace de SymbioLink, navega a `/go/:linkId`.
- El servidor emite `302 Found` hacia la URL final del enlace e inserta el evento `LinkClicked` en RabbitMQ.
- Tiempo de salto < 15 ms, con conteo infalible contra AdBlockers.

---

## 📈 3. Ingesta No Bloqueante y Tablas Rollup O(1)

1. **Ingesta 202 Accepted:** Los endpoints de tracking de `ms-analytics` responden inmediatamente con `202 Accepted` y encolan el evento en PostgreSQL (`analytics_raw`).
2. **Rollup Diario:** Un proceso de consolidación periódico alimenta `analytics_cqrs.daily_profile_rollups` y `daily_link_rollups`.
3. **Consulta Instantánea:** El panel `/dashboard` del creador obtiene sus métricas históricas mediante lecturas O(1) de clave primaria indexada `(profile_id, date)`.

---

## 🔗 Referencias Cruzadas
- [[MOC-SymbioLink]]
- [[Estrategia-Frontend-Angular-SSR-CSR]]
- [[Catalogo-Contratos-Endpoints-REST]]
- [[Catalogo-Eventos-AMQP-RabbitMQ]]
