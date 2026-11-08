---
title: "Fase 4: Planes de Suscripción, Cuotas y Políticas Reactivas de Downgrade"
type: project
status: active
tags:
  - project/fase-4
  - service/ms-plan
  - service/ms-profile
  - patterns/downgrade-policy
aliases:
  - "Fase 4"
  - "Planes y Downgrade"
date: 2026-10-16
updated: 2026-11-06
related:
  - "[[MOC-SymbioLink]]"
  - "[[Catalogo-Contratos-Endpoints-REST]]"
  - "[[Catalogo-Eventos-AMQP-RabbitMQ]]"
  - "[[Especificacion-DDL-Bases-de-Datos]]"
---

# 💳 Fase 4: Planes, Cuotas y Políticas de Downgrade (SymbioLink)

La **Fase 4** gobierna el licenciamiento por cuenta, la ampliación de cuotas (Upgrade a PRO / ENTERPRISE) y la degradación automática controlada cuando un usuario vuelve al plan Básico.

---

## ⚖️ Modelo de Licenciamiento por Cuenta (1:N)

- **Una cuenta (`account_id`)** posee una única suscripción en `ms-plan`.
- La suscripción determina el *pool* de capacidades de la cuenta:
  - **Plan BÁSICO (\$0.00/mes, ID `11111111-1111-1111-1111-111111111111`):** 1 perfil público, 5 enlaces activos, templates estándar, branding visible de SymbioLink.
  - **Plan PRO (\$9.99/mes, ID `22222222-2222-2222-2222-222222222222`):** Hasta 10 perfiles públicos, enlaces activos ilimitados (`limit_value = NULL`), templates premium, ocultación de marca (`hide_branding = true`), enlaces programados y analítica avanzada.
  - **Plan ENTERPRISE (\$29.99/mes, ID `33333333-3333-3333-3333-333333333333`):** Hasta 20 perfiles públicos, enlaces activos ilimitados (`limit_value = NULL`), templates premium, ocultación de marca (`hide_branding = true`), enlaces programados y analítica avanzada.

---

## 📉 Cascada Reactiva de Downgrade (`AdjustProfilesToBasicPlan`)

Cuando un usuario desciende de PRO a Básico (`POST /api/v1/plans/downgrade`), `ms-plan` emite `EntitlementsChangedIntegrationEvent`. Al recibirlo, `ms-profile` ejecuta la política reactiva:
1. **Ocultación de Marca:** Restaura `hide_branding = false`.
2. **Templates Premium:** Si el perfil utilizaba un tema premium, lo resetea al tema por defecto `"minimal"`.
3. **Enlaces Programados:** Limpia todas las fechas de programación (`clearSchedule()`).
4. **Recorte de Enlaces Activos:** Ordena los enlaces por `sortOrder ASC`. Mantiene activos los primeros 5 enlaces y desactiva (`deactivate()`) cualquier excedente sin borrarlos de la base de datos.

---

## 🔗 Referencias Cruzadas
- [[MOC-SymbioLink]]
- [[Catalogo-Contratos-Endpoints-REST]]
- [[Catalogo-Eventos-AMQP-RabbitMQ]]
- [[Especificacion-DDL-Bases-de-Datos]]
