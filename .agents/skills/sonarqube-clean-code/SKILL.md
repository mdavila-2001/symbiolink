---
name: sonarqube-clean-code
description: Guía operativa y catálogo de patrones para escribir código con Calificación 'A' en SonarQube, cero warnings, cero code smells, cero bugs y cero vulnerabilidades en Java, TypeScript y Python. Complementa a clean-code, solid-principles y code-complexity-metrics.
---

# SonarQube Clean as You Code — Guía Operativa de Calidad Total

Esta skill proporciona las directrices y patrones concretos para garantizar que cada línea de código cumpla con los estándares más estrictos de análisis estático (SonarQube / SonarCloud), alcanzando calificación **'A'** en todas las dimensiones y evitando que el pipeline de CI/CD falle por Quality Gate.

---

## 1. LAS 5 DIMENSIONES DEL QUALITY GATE SONARQUBE

| Dimensión | Calificación Exigida | Umbral Máximo Permitido | Acción Inmediata ante Desviación |
| :--- | :--- | :--- | :--- |
| **Maintainability** | **A** | Debt Ratio <= 5% (0 Code Smells Blocker/Critical/Major) | Refactorizar funciones largas, extraer constantes y reducir complejidad cognitiva. |
| **Reliability** | **A** | **0 Bugs** en código nuevo | Corregir posibles desreferencias nulas, manejo de promesas y fugas de recursos. |
| **Security** | **A** | **0 Vulnerabilidades** | Eliminar concatenación SQL, inyecciones de comandos y exposición de secretos. |
| **Security Hotspots**| **100% Revisados** | 0 Hotspots pendientes o inseguros | Usar generadores criptográficos seguros (`SecureRandom`, `crypto.randomUUID()`). |
| **Duplication** | **A** | **<= 3.0%** de duplicación en código nuevo | Extraer abstracciones compartidas o utilidades puras. |

---

## 2. PATRONES ANTICIPATORIOS CONTRA CODE SMELLS COMUNES

### 2.1. Literales de String Duplicados (SonarQube S1192)
SonarQube genera una advertencia cada vez que un literal de String de 3 o más caracteres se repite 3 o más veces en el mismo archivo.
- **Solución:** Extraer siempre a constantes inmutables privadas o de módulo.

```typescript
// ❌ INCORRECTO: Viola S1192 por repetición de "application/json"
headers.set('Content-Type', 'application/json');
headers.set('Accept', 'application/json');
return res.type('application/json').send(body);

// ✅ CORRECTO: Constante reutilizable
const MIME_APPLICATION_JSON = 'application/json' as const;

headers.set('Content-Type', MIME_APPLICATION_JSON);
headers.set('Accept', MIME_APPLICATION_JSON);
return res.type(MIME_APPLICATION_JSON).send(body);
```

### 2.2. Aplanamiento de Complejidad Cognitiva (SonarQube S3776)
SonarQube penaliza el anidamiento (`if` dentro de `if`, dentro de `for`), asignando un peso exponencial a cada nivel de indentación.
- **Solución:** Aplicar **Guard Clauses (Early Return)** y descomposición en funciones puras.

```java
// ❌ INCORRECTO: Complejidad cognitiva = 9 (Supera el umbral de 8)
public void processNotification(User user, Alert alert) {
    if (user != null) {
        if (user.isActive()) {
            if (alert != null) {
                if (alert.isUrgent()) {
                    smsService.send(user.getPhone(), alert.getMessage());
                } else {
                    emailService.send(user.getEmail(), alert.getMessage());
                }
            }
        }
    }
}

// ✅ CORRECTO: Complejidad cognitiva = 2 (Guard clauses y retorno temprano)
public void processNotification(User user, Alert alert) {
    if (user == null || !user.isActive() || alert == null) {
        return;
    }
    dispatchAlert(user, alert);
}

private void dispatchAlert(User user, Alert alert) {
    if (alert.isUrgent()) {
        smsService.send(user.getPhone(), alert.getMessage());
        return;
    }
    emailService.send(user.getEmail(), alert.getMessage());
}
```

### 2.3. Cierre Determinista de Recursos y Fugas de Memoria (SonarQube S2095 / S2115)
Cualquier flujo de I/O, conexión de socket, transacción o cliente HTTP debe cerrarse bajo cualquier escenario de fallo.
- **Java:** Usar `try-with-resources` (`AutoCloseable`).
- **Python:** Usar administradores de contexto `with`.
- **TypeScript / Node:** Usar bloques `try ... finally` con método explícito `close()` o `dispose()`.

```python
# ❌ INCORRECTO: Si read() lanza excepción, el descriptor queda abierto
def read_configuration(file_path: str) -> str:
    f = open(file_path, "r", encoding="utf-8")
    content = f.read()
    f.close()
    return content

# ✅ CORRECTO: Context manager garantiza cierre aún ante excepciones (S2115)
def read_configuration(file_path: str) -> str:
    with open(file_path, "r", encoding="utf-8") as f:
        return f.read()
```

### 2.4. Promesas y Errores Tipados (SonarQube S6544 / S3457)
- **TypeScript:** En promesas rechazadas o al lanzar excepciones, siempre rechazar o lanzar instancias de `Error` (o subclases derivadas). PROHIBIDO rechazar con strings planos o números.

```typescript
// ❌ INCORRECTO: Viola S6544 (Rejecting with a string loses stacktrace)
return Promise.reject("Operation failed");

// ✅ CORRECTO:
return Promise.reject(new Error("Operation failed"));
```

---

## 3. SECURITY HOTSPOTS & VULNERABILIDADES

### 3.1. Generación de Valores Aleatorios
- **PROHIBIDO:** Usar `Math.random()` (JS), `java.util.Random` (Java) o `random` (Python) para tokens, identificadores de sesión, passwords o tokens de reseteo.
- **OBLIGATORIO:** Usar generadores criptográficamente seguros:
  - Java: `java.security.SecureRandom`
  - TypeScript / Node: `crypto.randomBytes()`, `crypto.randomUUID()`
  - Python: `secrets` module (`secrets.token_urlsafe()`, `secrets.token_hex()`)

### 3.2. Expresiones Regulares Seguras (ReDoS)
- Evitar cuantificadores anidados sobre grupos ambiguos (`(a+)+` o `(a|aa)+`), los cuales provocan retroceso catastrófico (Catastrophic Backtracking) ante payloads maliciosos.

---

## 4. CHECKLIST PRE-COMMIT "ZERO WARNINGS"

Antes de comitear o entregar código, verifica:
- [ ] ¿Hay algún literal de String repetido 3+ veces? Si es así, ¿se extrajo a constante?
- [ ] ¿Hay variables, imports o parámetros no utilizados? (SonarQube los marca como Code Smells inmediatos).
- [ ] ¿Algún método tiene más de 3 niveles de indentación o complejidad cognitiva > 8?
- [ ] ¿Se utiliza `try-with-resources` o `with` en cada descriptor de archivo, stream o sesión de BD?
- [ ] ¿Todas las promesas en TypeScript se rechazan con instancias de `Error`?
- [ ] ¿Se eliminaron todos los `@SuppressWarnings` o `# noqa` injustificados?
