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
updated: 2026-11-17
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

Cuando un usuario desciende de PRO a Básico por downgrade inmediato (`POST /api/v1/plans/downgrade`), reembolso (`POST /api/v1/payments/:paymentId/refund` en `ms-payment` → evento `payment.refunded`) o vencimiento de ciclo (`run_subscription_expiry` tras `cancel_at_period_end` o tras 7 días en `PAST_DUE`), `ms-plan` emite `EntitlementsChangedIntegrationEvent`. Al recibirlo, `ms-profile` ejecuta en una sola transacción la política reactiva (`AdjustProfilesToBasicPlanUseCase`):
1. **Ocultación de Marca:** Restaura `hide_branding = false`.
2. **Templates Premium:** Si el perfil utilizaba un tema premium, lo resetea al tema por defecto `"minimal"`.
3. **Enlaces Programados:** Limpia todas las fechas de programación (`clearSchedule()`).
4. **Recorte de Enlaces Activos:** Ordena los enlaces por `sortOrder ASC`. Mantiene activos los primeros 5 enlaces y desactiva (`deactivate()`) cualquier excedente sin borrarlos de la base de datos.

> [!NOTE] Gestión administrativa de límites (`T-04.11`)
> El contrato `PATCH /api/v1/admin/plans/:tier/limits` permanece especificado en [[Catalogo-Contratos-Endpoints-REST]], mientras que su implementación y edición interactiva desde `web-client` se planificaron para el [[Sprint-05-personalizacion-estadisticas-y-cierre|Sprint 05]].

---

## 🔗 Referencias Cruzadas
- [[MOC-SymbioLink]]
- [[Catalogo-Contratos-Endpoints-REST]]
- [[Catalogo-Eventos-AMQP-RabbitMQ]]
- [[Especificacion-DDL-Bases-de-Datos]]
