// ==============================================================================
// DATABASE: symbio_template_db (MongoDB Atlas)
// SERVICIO: ms-template (NestJS 10+ + TypeScript + Mongoose)
// PATRÓN: Custom Collections con validación $jsonSchema estricta y TTL Outbox
// EJECUCIÓN: mongosh o consola web de MongoDB Atlas
// ==============================================================================

// 1. COLECCIÓN: templates (Catálogo maestro de temas y Design Tokens)
db.createCollection("templates", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["_id", "name", "category", "isPremium", "active", "version", "tokens", "createdAt", "updatedAt"],
      properties: {
        _id: {
          bsonType: "string",
          pattern: "^[a-z0-9_-]{3,64}$",
          description: "Slug único del template en minúsculas"
        },
        name: {
          bsonType: "string",
          minLength: 3,
          maxLength: 100,
          description: "Nombre legible del template"
        },
        description: {
          bsonType: ["string", "null"],
          maxLength: 255
        },
        category: {
          enum: ["MINIMAL", "DARK", "CREATOR", "PROFESSIONAL"],
          description: "Categoría oficial requerida por el dominio"
        },
        isPremium: {
          bsonType: "bool"
        },
        active: {
          bsonType: "bool"
        },
        version: {
          bsonType: "number",
          minimum: 1
        },
        previewImageUrl: {
          bsonType: ["string", "null"],
          pattern: "^https?://.*"
        },
        tokens: {
          bsonType: "object",
          required: ["global", "card", "button", "avatar", "animation"],
          properties: {
            global: {
              bsonType: "object",
              required: ["fontFamily", "backgroundColor", "textColor", "accentColor"],
              properties: {
                fontFamily: { bsonType: "string" },
                backgroundColor: { bsonType: "string", pattern: "^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{8})$" },
                textColor: { bsonType: "string", pattern: "^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{8})$" },
                accentColor: { bsonType: "string", pattern: "^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{8})$" }
              }
            },
            card: {
              bsonType: "object",
              required: ["backgroundColor", "textColor", "borderWidth", "borderColor", "borderRadius"],
              properties: {
                backgroundColor: { bsonType: "string" },
                textColor: { bsonType: "string" },
                borderWidth: { bsonType: "string" },
                borderColor: { bsonType: "string" },
                borderRadius: { bsonType: "string" },
                shadow: { bsonType: "string" }
              }
            },
            button: {
              bsonType: "object",
              required: ["variant", "backgroundColor", "textColor", "borderRadius", "hoverBackgroundColor", "hoverTextColor"],
              properties: {
                variant: { enum: ["SOLID", "OUTLINE", "SOFT", "GHOST"] },
                backgroundColor: { bsonType: "string" },
                textColor: { bsonType: "string" },
                borderColor: { bsonType: "string" },
                borderWidth: { bsonType: "string" },
                borderRadius: { bsonType: "string" },
                hoverBackgroundColor: { bsonType: "string" },
                hoverTextColor: { bsonType: "string" },
                hoverBorderColor: { bsonType: "string" },
                hoverScale: { bsonType: "number" }
              }
            },
            avatar: {
              bsonType: "object",
              required: ["borderRadius", "borderWidth", "borderColor"],
              properties: {
                borderRadius: { bsonType: "string" },
                borderWidth: { bsonType: "string" },
                borderColor: { bsonType: "string" }
              }
            },
            animation: {
              bsonType: "object",
              required: ["enabled", "type", "durationMs"],
              properties: {
                enabled: { bsonType: "bool" },
                type: { enum: ["NONE", "PULSE", "FADE", "BOUNCE", "SHIMMER"] },
                durationMs: { bsonType: "number", minimum: 0 }
              }
            },
            backgroundMedia: {
              bsonType: ["object", "null"],
              properties: {
                type: { enum: ["IMAGE", "VIDEO", "GRADIENT"] },
                url: { bsonType: "string" },
                opacity: { bsonType: "number", minimum: 0, maximum: 1 },
                blur: { bsonType: "number", minimum: 0 }
              }
            },
            customCssVariables: {
              bsonType: "object"
            }
          }
        },
        createdAt: { bsonType: "date" },
        updatedAt: { bsonType: "date" }
      }
    }
  }
});

// Índices optimizados para consulta y catálogo
db.templates.createIndex({ active: 1, category: 1, isPremium: 1 }, { name: "idx_templates_catalog" });

// 2. COLECCIÓN: template_outbox (Eventos de publicación con TTL)
db.createCollection("template_outbox");

// Índice TTL para auto-purga de eventos publicados tras 7 días (604800 segundos)
db.template_outbox.createIndex(
  { publishedAt: 1 },
  { expireAfterSeconds: 604800, name: "idx_outbox_ttl_purge" }
);

// Índice único sobre eventId para garantizar idempotencia
db.template_outbox.createIndex(
  { eventId: 1 },
  { unique: true, name: "uk_outbox_event_id" }
);

// Índice parcial para consultas instantáneas O(1) del worker relay
db.template_outbox.createIndex(
  { createdAt: 1 },
  { partialFilterExpression: { publishedAt: null }, name: "idx_outbox_pending_relay" }
);

// 3. SEED INICIAL: Template "minimal" por defecto
db.templates.updateOne(
  { _id: "minimal" },
  {
    $setOnInsert: {
      _id: "minimal",
      name: "Minimalist Clean",
      description: "Tema blanco y negro minimalista y de alto rendimiento",
      category: "MINIMAL",
      isPremium: false,
      active: true,
      version: 1,
      previewImageUrl: "https://assets.symbiolink.io/templates/minimal-preview.webp",
      tokens: {
        global: {
          fontFamily: "Inter, sans-serif",
          backgroundColor: "#FFFFFF",
          textColor: "#111827",
          accentColor: "#2563EB"
        },
        card: {
          backgroundColor: "#F9FAFB",
          textColor: "#111827",
          borderWidth: "1px",
          borderColor: "#E5E7EB",
          borderRadius: "12px",
          shadow: "0 1px 3px 0 rgba(0, 0, 0, 0.1)"
        },
        button: {
          variant: "SOLID",
          backgroundColor: "#111827",
          textColor: "#FFFFFF",
          borderColor: "#111827",
          borderWidth: "1px",
          borderRadius: "8px",
          hoverBackgroundColor: "#1F2937",
          hoverTextColor: "#FFFFFF",
          hoverBorderColor: "#1F2937",
          hoverScale: 1.02
        },
        avatar: {
          borderRadius: "9999px",
          borderWidth: "2px",
          borderColor: "#E5E7EB"
        },
        animation: {
          enabled: true,
          type: "FADE",
          durationMs: 200
        },
        backgroundMedia: null,
        customCssVariables: {}
      },
      createdAt: new Date(),
      updatedAt: new Date()
    }
  },
  { upsert: true }
);
