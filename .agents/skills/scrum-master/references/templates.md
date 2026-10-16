# Scrum templates (vault notes, in Spanish)

## Product-Backlog.md (`07-Sprints/`, created once)

```markdown
---
title: "Product Backlog de SymbioLink"
type: backlog
status: active
tags:
  - project/backlog
  - scrum/product-backlog
aliases:
  - "Product Backlog"
date: YYYY-MM-DD
updated: YYYY-MM-DD
sprint_length_days: 0
related:
  - "[[MOC-SymbioLink]]"
---

# Product Backlog

> [!IMPORTANT]
> Solo el Product Owner ordena este backlog y fija el Product Goal.

## Product Goal
<una frase, definida por el Product Owner>

## Definition of Done
Una historia está Done cuando cumple los puntos aplicables de la sección 6 de `CLAUDE.md` y la nota del vault está actualizada.

## Épicas
- [[Fase-N-...]]

## Backlog ordenado
| ID | Historia | Criterios de aceptación | Pts | Fase | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| US-001 | Como ... quiero ... para ... | Dado ... cuando ... entonces ... | 3 | [[Fase-N-...]] | ready |

Estados: `idea` -> `refined` -> `ready` -> `in-sprint` -> `done`.

## Navegación
- [[MOC-SymbioLink]]
```

## Sprint-NN-<slug>.md (`07-Sprints/`, one per sprint)

```markdown
---
title: "Sprint NN: <Sprint Goal corto>"
type: sprint
status: planned # planned | active | done | cancelled
sprint: NN
goal: "<Sprint Goal>"
start: YYYY-MM-DD
end: YYYY-MM-DD
committed_points: 0
done_points: 0
tags:
  - project/sprint-NN
aliases:
  - "Sprint NN"
date: YYYY-MM-DD
updated: YYYY-MM-DD
related:
  - "[[Product-Backlog]]"
  - "[[MOC-SymbioLink]]"
---

# Sprint NN: <Sprint Goal corto>

> [!IMPORTANT]
> **Sprint Goal:** <una frase, fijada en la planificación>

## Sprint Backlog
| ID | Historia | Pts | Servicio / Módulo | Estado |
| :--- | :--- | :--- | :--- | :--- |

## Riesgos y dependencias
-

## Registro diario
- YYYY-MM-DD: avance / plan / impedimentos

## Review
- **Incremento:**
- **Feedback:**
- **Cambios propuestos al backlog:**

## Retrospectiva
- **Funcionó:**
- **Dolió:**
- **Acciones (máx. 3, con responsable):**
  - [ ] 

## Navegación
- [[Product-Backlog]] · [[MOC-SymbioLink]]
```
