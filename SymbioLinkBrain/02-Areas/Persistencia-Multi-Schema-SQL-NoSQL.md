---
title: "Área: Persistencia Multi-Schema SQL y NoSQL"
type: concept
status: permanent
tags:
  - database/multi-schema
  - database/postgresql
  - database/mongodb
aliases:
  - "Multi-Schema Persistence"
  - "Reglas de Base de Datos"
date: 2026-10-16
updated: 2026-10-20
related:
  - "[[MOC-SymbioLink]]"
  - "[[05-persistencia-seguridad-db]]"
  - "[[Especificacion-DDL-Bases-de-Datos]]"
---

# 💾 Área: Persistencia Multi-Schema SQL y NoSQL (SymbioLink)

La capa de datos de **SymbioLink** combina bases de datos relacionales serverless en **NeonDB (PostgreSQL 16+)** y base documental en **MongoDB Atlas**, organizadas bajo un modelo estricto de seguridad multi-esquema.

---

## 🏛️ 1. Principio de Aislamiento Multi-Schema en PostgreSQL

> [!IMPORTANT]
> **Prohibición de `public`:**
> El esquema por defecto `public` de PostgreSQL expone tablas compartidas a cualquier usuario de conexión. Por norma de seguridad Zero-Trust:
> 1. Se ejecuta `REVOKE ALL ON SCHEMA public FROM PUBLIC;`.
> 2. Las extensiones (`pgcrypto`, `uuid-ossp`) residen en su propio esquema `extensions`.
> 3. Las tablas de entidades puras residen en `*_core` (ej. `profile_core`, `identity_core`).
> 4. Las tablas de soporte de infraestructura residen en `*_infra` (ej. `profile_infra.outbox_messages`, `inbox_events`).

---

## ⚡ 2. Estrategia de Concurrencia: Optimista vs Pesimista

### A. Control de Concurrencia Optimista (OCC)
- Aplicado en entidades modificadas por el propio usuario (ej. `Profile`, `Link`).
- Implementado mediante una columna `version BIGINT NOT NULL DEFAULT 0` con la anotación `@Version` en JPA / Hibernate o filtros de actualización en NestJS/Django.
- Si dos peticiones intentan guardar cambios simultáneos sobre el mismo perfil, una fallará con `OptimisticLockException`, impidiendo actualizaciones perdidas (*lost updates*).

### B. Bloqueo Pesimista (Pessimistic Locking)
- **Problema de Carrera (TOCTOU):** Si un usuario con Plan BÁSICO (límite: 1 perfil) abre dos pestañas y envía dos comandos `POST /api/v1/profiles` al mismo milisegundo, dos transacciones concurrentes leerían `COUNT(*) = 0` y crearían 2 perfiles, violando la cuota del plan.
- **Solución:** Al evaluar la cuota en `CreateProfileUseCase`, la transacción adquiere un bloqueo pesimista exclusivo de fila:
  ```sql
  SELECT * FROM profile_core.entitlements_projections 
  WHERE account_id = :accId 
  FOR UPDATE;
  ```
  Esto serializa las creaciones para esa cuenta específica sin degradar el rendimiento de los demás usuarios del sistema.

---

## 🍃 3. Blindaje Documental en MongoDB Atlas

- **Validación con `$jsonSchema`:** La colección `templates` cuenta con una regla BSON que rechaza a nivel de motor cualquier documento que carezca de campos obligatorios o que contenga colores hexadecimales inválidos.
- **Purga TTL en Outbox:** La colección `template_outbox` cuenta con un índice TTL que purga automáticamente los registros 7 días después de haber sido publicados (`publishedAt`).

---

## 🔐 4. Rol de aplicación por servicio

El dueño de la base (`neondb_owner`) conserva `CREATE` sobre `public`, por lo que el runtime usa un rol distinto por servicio (`<svc>_app_user`) con DML únicamente sobre sus esquemas. Ver [[ADR-003-Rol-DML-de-Aplicacion-y-Nomenclatura-BD]].

---

## 🔗 Referencias Cruzadas
- [[MOC-SymbioLink]]
- [[Especificacion-DDL-Bases-de-Datos]]
- [[05-persistencia-seguridad-db]]
- [[Catalogo-Templates-MongoDB-JsonSchema]]
- [[ADR-003-Rol-DML-de-Aplicacion-y-Nomenclatura-BD]]
