---
title: "Área: Gobernanza de Scaffolding y Generación CLI en Frameworks"
type: concept
status: permanent
tags:
  - architecture/governance
  - tooling/cli
  - angular/cli
  - nestjs/cli
  - django/clean-architecture
  - spring-boot/hexagonal
aliases:
  - "Gobernanza de Scaffolding CLI"
  - "CLI Generation Standards"
date: 2026-10-16
updated: 2026-10-16
related:
  - "[[MOC-SymbioLink]]"
  - "[[Estrategia-Frontend-Angular-SSR-CSR]]"
  - "[[Arquitectura-Microservicios-DDD]]"
  - "[[Gobernanza-Convenciones-Codigo]]"
---

# 🛠️ Área: Gobernanza de Scaffolding y Generación CLI en Frameworks (SymbioLink)

En un monorepo políglota como **SymbioLink**, el uso descuidado de comandos CLI por defecto (`ng generate`, `nest generate`, `python manage.py startapp`, etc.) representa un alto riesgo de contaminación de la raíz, generación de código con patrones obsoletos (`NgModule`, clases de guardas legadas) o violación de las fronteras arquitectónicas (DDD / Hexagonal / Clean Architecture).

Esta área define las directivas formales para gobernar la ejecución de herramientas CLI y asegurar la integridad de los archivos creados.

---

## 🧭 1. Principios Rectores de Scaffolding en el Monorepo

```mermaid
flowchart TD
    CLI["Invocación CLI (ng, nest, startapp)"] --> CheckPath["Confinamiento de Path (apps/<app>/...)"]
    CheckPath --> Flags["Flags Obligatorios (--standalone, --change-detection=OnPush, etc.)"]
    Flags --> Restructure["Reestructuración Inmediata (Clean/Hexagonal)"]
    Restructure --> QualityGate["Sanitización & Quality Gate (SonarQube 'A', <=20 líneas, 0 warnings)"]
```

1. **Aislamiento de Directorio (Path Confinement):**
   - NUNCA ejecutar generadores en la raíz del repositorio sin el flag de proyecto (`--project`) o sin cambiar el contexto de trabajo (`cd apps/<servicio>`).
   - Evitar contaminación de la raíz con archivos huérfanos.
2. **Flags Obligatorios Modernos:**
   - Prevenir la generación de esqueletos obsoletos forzando flags de arquitectura (ej. Standalone y OnPush en Angular).
3. **Reestructuración Inmediata Post-Generación:**
   - Cuando un framework genera una estructura plana y acoplada (como Django `startapp`), es obligatorio reorganizar inmediatamente los archivos en las capas de Clean Architecture.

---

## 🅰️ 2. Frontend: Angular 21+ (`ng generate`)

Regulado por la regla contextual `08-framework-cli-scaffolding.mdc` y `01-frontend-angular-ssr-csr.mdc`:

### 2.1. Componentes Dumb (Presentación)
- **Comando:**
  ```bash
  npx ng g c features/<feature>/components/<name> --standalone --change-detection=OnPush --style=css
  ```
- **Ajustes Inmediatos:**
  - Migrar `@Input` / `@Output` generados a Signals nativos: `input.required<T>()`, `output<T>()`.
  - Cero inyección de `HttpClient` o dependencias de infraestructura.

### 2.2. Componentes Smart (Contenedores)
- **Comando:**
  ```bash
  npx ng g c features/<feature>/containers/<name> --standalone --style=css
  ```
- **Ajustes Inmediatos:**
  - Implementar la máquina de estados exhaustiva: `type ViewState = 'LOADING' | 'LOADED' | 'EMPTY' | 'QUOTA_LOCKED_403' | 'ERROR'`.
  - Conectar mediante Signals reactivos (`signal`, `computed`, `rxResource`).

### 2.3. Guardas e Interceptores Funcionales
- **Comando:**
  ```bash
  npx ng g g core/guards/<name> --functional
  npx ng g interceptor core/interceptors/<name> --functional
  ```
- **Prohibición:** Prohibido generar clases que implementen interfaces deprecadas (`CanActivate`, `HttpInterceptor`).

---

## 🐱 3. Backend Node: NestJS (`nest generate`)

Regulado por la regla contextual `08-framework-cli-scaffolding.mdc` y `04-node-nestjs-gateway-eda.mdc`:

- **Confinamiento de Proyecto:**
  ```bash
  cd apps/<servicio> && nest g <schematic> <path> --flat=false
  # O desde la raíz:
  npx nest g <schematic> <path> --project=<servicio> --flat=false
  ```
- **Controladores Delgados (Thin Controllers):**
  - Cero lógica de negocio en controladores generados.
  - Validación obligatoria mediante DTOs inmutables y decoradores de `class-validator`.
- **Servicios y Puertos DDD:**
  - En `ms-template` y `ms-analytics`, los servicios deben implementar interfaces de puertos de dominio (`implements DomainPort`) y registrarse mediante tokens de inyección explícitos.

---

## 🐍 4. Backend Python: Django Clean (`startapp`)

Regulado por la regla contextual `08-framework-cli-scaffolding.mdc` y `03-python-django-clean.mdc`:

- **Problema:** `python manage.py startapp` genera un layout plano (`models.py`, `views.py`, etc.).
- **Protocolo de Reestructuración:**
  - Crear inmediatamente los paquetes de Clean Architecture concéntrica:
    - `domain/models/` (`@dataclass(frozen=True)` puro, cero Django ORM).
    - `domain/ports/` (Interfaces abstractas `abc.ABC`).
    - `application/use_cases/` (Servicios y casos de uso).
    - `infrastructure/persistence/` (`models.py` ORM y repositorios).
    - `interfaces/api/` (Endpoints Ninja / DRF).
  - Eliminar los archivos planos por defecto para evitar ambigüedad.

---

## ☕ 5. Backend Java: Spring Boot Hexagonal

Regulado por la regla contextual `08-framework-cli-scaffolding.mdc` y `02-java-spring-ddd-hexagonal.mdc`:

- **Estructura de Paquetes Obligatoria:**
  ```text
  com.symbiolink.<service>.<feature>/
  ├── domain/model/          # Entidades puras y Value Objects (Cero Spring/JPA)
  ├── domain/port/in/        # Interfaces de casos de uso
  ├── domain/port/out/       # Interfaces de persistencia y clientes externos
  ├── application/service/   # Implementación de casos de uso
  └── infrastructure/adapter/
      ├── in/web/            # Controladores REST y DTOs
      └── out/persistence/   # Entidades JPA y Repositorios Spring Data
  ```
- **Pureza de Dominio:** Cero anotaciones `@Entity` o `@Component` en el paquete `domain/`.

---

## 🧹 6. Sanitización y Quality Gate Post-Scaffolding

Antes de dar por concluida la creación de archivos mediante generadores CLI:
1. Eliminar comentarios y stubs por defecto (`// TODO`, `# Create your views here`).
2. Eliminar métodos vacíos o ciclos de vida sin uso (`ngOnInit() {}`).
3. Verificar métodos <= 20 líneas y complejidad cognitiva <= 8 (Regla 00 y Regla 06).
4. Actualizar archivos barrel (`index.ts`) en módulos públicos.
