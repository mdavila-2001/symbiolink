// ==============================================================================
// DATABASE: symbiolink_template_db (MongoDB Atlas)
// SERVICIO: ms-template (NestJS + TypeScript + Mongoose)
// PATRÓN: Custom Collections con validación $jsonSchema estricta y TTL Outbox
// EJECUCIÓN: mongosh <MONGODB_URI> --file 06_symbiolink_template_mongo.js
//            (idempotente: re-ejecutable sin errores; usa collMod y upserts)
// REQUISITO: el usuario de la URI necesita el rol dbAdmin (collMod/createIndex)
// ==============================================================================
/* global db */

const HEX_COLOR_PATTERN = "^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{8})$";
const OUTBOX_TTL_SECONDS = 7 * 24 * 60 * 60;
const WHITE = "#FFFFFF";
const THIN_BORDER = "1px";
const PILL_RADIUS = "9999px";
const SANS_FONT = "Inter, sans-serif";

const hexColor = () => ({ bsonType: "string", pattern: HEX_COLOR_PATTERN });
const text = () => ({ bsonType: "string" });

// 1. COLECCIÓN: templates (Catálogo maestro de temas y Design Tokens)

const globalTokensSchema = {
  bsonType: "object",
  required: ["fontFamily", "backgroundColor", "textColor", "accentColor"],
  properties: {
    fontFamily: text(),
    backgroundColor: hexColor(),
    textColor: hexColor(),
    accentColor: hexColor()
  }
};

const cardTokensSchema = {
  bsonType: "object",
  required: ["backgroundColor", "textColor", "borderWidth", "borderColor", "borderRadius"],
  properties: {
    backgroundColor: hexColor(),
    textColor: hexColor(),
    borderWidth: text(),
    borderColor: hexColor(),
    borderRadius: text(),
    shadow: text()
  }
};

const buttonTokensSchema = {
  bsonType: "object",
  required: ["variant", "backgroundColor", "textColor", "borderRadius", "hoverBackgroundColor", "hoverTextColor"],
  properties: {
    variant: { enum: ["SOLID", "OUTLINE", "SOFT", "GHOST"] },
    backgroundColor: hexColor(),
    textColor: hexColor(),
    borderColor: hexColor(),
    borderWidth: text(),
    borderRadius: text(),
    hoverBackgroundColor: hexColor(),
    hoverTextColor: hexColor(),
    hoverBorderColor: hexColor(),
    hoverScale: { bsonType: "number" }
  }
};

const avatarTokensSchema = {
  bsonType: "object",
  required: ["borderRadius", "borderWidth", "borderColor"],
  properties: {
    borderRadius: text(),
    borderWidth: text(),
    borderColor: hexColor()
  }
};

const animationTokensSchema = {
  bsonType: "object",
  required: ["enabled", "type", "durationMs"],
  properties: {
    enabled: { bsonType: "bool" },
    type: { enum: ["NONE", "PULSE", "FADE", "BOUNCE", "SHIMMER"] },
    durationMs: { bsonType: "number", minimum: 0 }
  }
};

const backgroundMediaSchema = {
  bsonType: ["object", "null"],
  properties: {
    type: { enum: ["IMAGE", "VIDEO", "GRADIENT"] },
    url: text(),
    opacity: { bsonType: "number", minimum: 0, maximum: 1 },
    blur: { bsonType: "number", minimum: 0 }
  }
};

const templatesValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "name", "category", "isPremium", "active", "version", "tokens", "createdAt", "updatedAt"],
    properties: {
      _id: {
        bsonType: "string",
        pattern: "^[a-z0-9_-]{3,64}$",
        description: "Slug único del template en minúsculas"
      },
      name: { bsonType: "string", minLength: 3, maxLength: 100, description: "Nombre legible del template" },
      description: { bsonType: ["string", "null"], maxLength: 255 },
      category: {
        enum: ["MINIMAL", "DARK", "CREATOR", "PROFESSIONAL"],
        description: "Categoría oficial requerida por el dominio"
      },
      isPremium: { bsonType: "bool" },
      active: { bsonType: "bool" },
      version: { bsonType: "number", minimum: 1 },
      previewImageUrl: { bsonType: ["string", "null"], pattern: "^https?://.*" },
      tokens: {
        bsonType: "object",
        required: ["global", "card", "button", "avatar", "animation"],
        properties: {
          global: globalTokensSchema,
          card: cardTokensSchema,
          button: buttonTokensSchema,
          avatar: avatarTokensSchema,
          animation: animationTokensSchema,
          backgroundMedia: backgroundMediaSchema,
          customCssVariables: { bsonType: "object" }
        }
      },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" }
    }
  }
};

function ensureCollection(name, options) {
  if (db.getCollectionInfos({ name }).length === 0) {
    db.createCollection(name, options);
    return;
  }
  if (options.validator) {
    // collMod sustituye el validador completo: siempre se envía el esquema íntegro
    db.runCommand({ collMod: name, ...options });
  }
}

ensureCollection("templates", {
  validator: templatesValidator,
  validationLevel: "strict",
  validationAction: "error"
});

// Índices optimizados para consulta y catálogo
db.templates.createIndex({ active: 1, category: 1, isPremium: 1 }, { name: "idx_templates_catalog" });

// 2. COLECCIÓN: template_outbox (Eventos de publicación con TTL)
ensureCollection("template_outbox", {});

// Índice TTL: purga eventos 7 días después de publicados (solo aplica a publishedAt tipo Date)
db.template_outbox.createIndex(
  { publishedAt: 1 },
  { expireAfterSeconds: OUTBOX_TTL_SECONDS, name: "idx_outbox_ttl_purge" }
);

// Índice único sobre eventId para garantizar idempotencia
db.template_outbox.createIndex({ eventId: 1 }, { unique: true, name: "uk_outbox_event_id" });

// Índice parcial para el worker relay: debe consultar exactamente { publishedAt: null }
db.template_outbox.createIndex(
  { createdAt: 1 },
  { partialFilterExpression: { publishedAt: null }, name: "idx_outbox_pending_relay" }
);

// 3. SEED IDEMPOTENTE: 4 temas fundacionales (minimal/dark Básico, creator/professional Pro)

const FOUNDATIONAL_THEMES = [
  {
    _id: "minimal",
    name: "Minimalist Clean",
    description: "Tema blanco y negro minimalista y de alto rendimiento",
    category: "MINIMAL",
    isPremium: false,
    previewImageUrl: "https://assets.symbiolink.io/templates/minimal-preview.webp",
    tokens: {
      global: { fontFamily: SANS_FONT, backgroundColor: WHITE, textColor: "#111827", accentColor: "#2563EB" },
      card: {
        backgroundColor: "#F9FAFB",
        textColor: "#111827",
        borderWidth: THIN_BORDER,
        borderColor: "#E5E7EB",
        borderRadius: "12px",
        shadow: "0 1px 3px 0 rgba(0, 0, 0, 0.1)"
      },
      button: {
        variant: "SOLID",
        backgroundColor: "#111827",
        textColor: WHITE,
        borderColor: "#111827",
        borderWidth: THIN_BORDER,
        borderRadius: "8px",
        hoverBackgroundColor: "#1F2937",
        hoverTextColor: WHITE,
        hoverBorderColor: "#1F2937",
        hoverScale: 1.02
      },
      avatar: { borderRadius: PILL_RADIUS, borderWidth: "2px", borderColor: "#E5E7EB" },
      animation: { enabled: true, type: "FADE", durationMs: 200 },
      backgroundMedia: null,
      customCssVariables: {}
    }
  },
  {
    _id: "dark",
    name: "Dark Mode",
    description: "Tema oscuro de alto contraste con acento esmeralda",
    category: "DARK",
    isPremium: false,
    previewImageUrl: "https://assets.symbiolink.io/templates/dark-preview.webp",
    tokens: {
      global: { fontFamily: SANS_FONT, backgroundColor: "#0B0F19", textColor: "#F3F4F6", accentColor: "#10B981" },
      card: {
        backgroundColor: "#111827",
        textColor: "#F3F4F6",
        borderWidth: THIN_BORDER,
        borderColor: "#1F2937",
        borderRadius: "12px",
        shadow: "0 4px 6px -1px rgba(0, 0, 0, 0.5)"
      },
      button: {
        variant: "SOLID",
        backgroundColor: "#10B981",
        textColor: "#0B0F19",
        borderColor: "#10B981",
        borderWidth: THIN_BORDER,
        borderRadius: "8px",
        hoverBackgroundColor: "#059669",
        hoverTextColor: WHITE,
        hoverBorderColor: "#059669",
        hoverScale: 1.02
      },
      avatar: { borderRadius: PILL_RADIUS, borderWidth: "2px", borderColor: "#10B981" },
      animation: { enabled: true, type: "FADE", durationMs: 200 },
      backgroundMedia: null,
      customCssVariables: {}
    }
  },
  {
    _id: "creator",
    name: "Creator Vibrant",
    description: "Diseño vibrante para creadores de contenido con micro-animaciones",
    category: "CREATOR",
    isPremium: true,
    previewImageUrl: "https://assets.symbiolink.io/templates/creator-preview.webp",
    tokens: {
      global: { fontFamily: "Poppins, sans-serif", backgroundColor: "#FDF2F8", textColor: "#1F2937", accentColor: "#EC4899" },
      card: {
        backgroundColor: WHITE,
        textColor: "#1F2937",
        borderWidth: THIN_BORDER,
        borderColor: "#FBCFE8",
        borderRadius: "20px",
        shadow: "0 8px 16px -4px rgba(236, 72, 153, 0.25)"
      },
      button: {
        variant: "SOFT",
        backgroundColor: "#EC4899",
        textColor: WHITE,
        borderColor: "#EC4899",
        borderWidth: THIN_BORDER,
        borderRadius: PILL_RADIUS,
        hoverBackgroundColor: "#DB2777",
        hoverTextColor: WHITE,
        hoverBorderColor: "#DB2777",
        hoverScale: 1.05
      },
      avatar: { borderRadius: PILL_RADIUS, borderWidth: "3px", borderColor: "#EC4899" },
      animation: { enabled: true, type: "BOUNCE", durationMs: 350 },
      backgroundMedia: null,
      customCssVariables: {}
    }
  },
  {
    _id: "professional",
    name: "Professional Corporate",
    description: "Paleta corporativa sobria con tipografía serif clásica",
    category: "PROFESSIONAL",
    isPremium: true,
    previewImageUrl: "https://assets.symbiolink.io/templates/professional-preview.webp",
    tokens: {
      global: { fontFamily: "Merriweather, serif", backgroundColor: "#F8FAFC", textColor: "#0F172A", accentColor: "#1E3A8A" },
      card: {
        backgroundColor: WHITE,
        textColor: "#0F172A",
        borderWidth: THIN_BORDER,
        borderColor: "#CBD5E1",
        borderRadius: "4px",
        shadow: "0 1px 2px 0 rgba(15, 23, 42, 0.08)"
      },
      button: {
        variant: "OUTLINE",
        backgroundColor: WHITE,
        textColor: "#1E3A8A",
        borderColor: "#1E3A8A",
        borderWidth: THIN_BORDER,
        borderRadius: "4px",
        hoverBackgroundColor: "#1E3A8A",
        hoverTextColor: WHITE,
        hoverBorderColor: "#1E3A8A",
        hoverScale: 1
      },
      avatar: { borderRadius: "8px", borderWidth: "2px", borderColor: "#1E3A8A" },
      animation: { enabled: false, type: "NONE", durationMs: 0 },
      backgroundMedia: null,
      customCssVariables: {}
    }
  }
];

function seedTemplate({ _id, ...fields }) {
  const now = new Date();
  db.templates.updateOne(
    { _id },
    { $setOnInsert: { ...fields, active: true, version: 1, createdAt: now, updatedAt: now } },
    { upsert: true }
  );
}

FOUNDATIONAL_THEMES.forEach(seedTemplate);
