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
      previewImageUrl: { bsonType: ["string", "null"], pattern: "^(https?://.*|/api/v1/media/files/.*)$" },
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

// 3. SEED IDEMPOTENTE: 4 temas fundacionales + 4 temas premium curados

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
        backgroundColor: "#F8FAFC",
        textColor: "#0F172A",
        borderWidth: THIN_BORDER,
        borderColor: "#E2E8F0",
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
        hoverBackgroundColor: "#1E293B",
        hoverTextColor: WHITE,
        hoverBorderColor: "#1E293B",
        hoverScale: 1.02
      },
      avatar: { borderRadius: PILL_RADIUS, borderWidth: "2px", borderColor: "#CBD5E1" },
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
      global: { fontFamily: SANS_FONT, backgroundColor: "#0B0F19", textColor: "#F8FAFC", accentColor: "#10B981" },
      card: {
        backgroundColor: "#111827",
        textColor: "#F8FAFC",
        borderWidth: THIN_BORDER,
        borderColor: "#1E293B",
        borderRadius: "12px",
        shadow: "0 4px 10px -2px rgba(0, 0, 0, 0.5)"
      },
      button: {
        variant: "SOLID",
        backgroundColor: "#10B981",
        textColor: "#052E16",
        borderColor: "#10B981",
        borderWidth: THIN_BORDER,
        borderRadius: "8px",
        hoverBackgroundColor: "#34D399",
        hoverTextColor: "#052E16",
        hoverBorderColor: "#34D399",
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
      global: { fontFamily: "Plus Jakarta Sans, sans-serif", backgroundColor: "#FFF1F2", textColor: "#1F2937", accentColor: "#E11D48" },
      card: {
        backgroundColor: WHITE,
        textColor: "#1F2937",
        borderWidth: THIN_BORDER,
        borderColor: "#FECDD3",
        borderRadius: "20px",
        shadow: "0 8px 18px -4px rgba(225, 29, 72, 0.18)"
      },
      button: {
        variant: "SOFT",
        backgroundColor: "#BE123C",
        textColor: WHITE,
        borderColor: "#BE123C",
        borderWidth: THIN_BORDER,
        borderRadius: PILL_RADIUS,
        hoverBackgroundColor: "#9F1239",
        hoverTextColor: WHITE,
        hoverBorderColor: "#9F1239",
        hoverScale: 1.04
      },
      avatar: { borderRadius: PILL_RADIUS, borderWidth: "3px", borderColor: "#E11D48" },
      animation: { enabled: true, type: "BOUNCE", durationMs: 320 },
      backgroundMedia: {
        type: "GRADIENT",
        url: "radial-gradient(circle at top right, #FFE4E6 0%, #FFF1F2 55%, #FFFFFF 100%)",
        opacity: 1,
        blur: 0
      },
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
  },
  {
    _id: "obsidian-neon",
    name: "Obsidian Neon",
    description: "Estética tecnológica oscura con acentos cian eléctricos y halo radial",
    category: "DARK",
    isPremium: true,
    previewImageUrl: "https://assets.symbiolink.io/templates/obsidian-neon-preview.webp",
    tokens: {
      global: { fontFamily: "Plus Jakarta Sans, sans-serif", backgroundColor: "#05070E", textColor: "#F8FAFC", accentColor: "#38BDF8" },
      card: {
        backgroundColor: "#0F172A",
        textColor: "#F8FAFC",
        borderWidth: THIN_BORDER,
        borderColor: "#1E3A5F",
        borderRadius: "14px",
        shadow: "0 12px 28px -8px rgba(56, 189, 248, 0.2)"
      },
      button: {
        variant: "OUTLINE",
        backgroundColor: "#0F172A",
        textColor: "#38BDF8",
        borderColor: "#38BDF8",
        borderWidth: THIN_BORDER,
        borderRadius: "10px",
        hoverBackgroundColor: "#38BDF8",
        hoverTextColor: "#05070E",
        hoverBorderColor: "#38BDF8",
        hoverScale: 1.03
      },
      avatar: { borderRadius: PILL_RADIUS, borderWidth: "2px", borderColor: "#38BDF8" },
      animation: { enabled: true, type: "PULSE", durationMs: 1200 },
      backgroundMedia: {
        type: "GRADIENT",
        url: "radial-gradient(circle at 20% 0%, #0C4A6E 0%, #05070E 60%)",
        opacity: 0.9,
        blur: 0
      },
      customCssVariables: {}
    }
  },
  {
    _id: "sunset-editorial",
    name: "Sunset Editorial",
    description: "Lienzo cálido editorial con acentos terracota y tipografía serif",
    category: "CREATOR",
    isPremium: true,
    previewImageUrl: "https://assets.symbiolink.io/templates/sunset-editorial-preview.webp",
    tokens: {
      global: { fontFamily: "Merriweather, serif", backgroundColor: "#FFF7ED", textColor: "#291509", accentColor: "#C2410C" },
      card: {
        backgroundColor: WHITE,
        textColor: "#291509",
        borderWidth: THIN_BORDER,
        borderColor: "#FED7AA",
        borderRadius: "16px",
        shadow: "0 6px 18px -6px rgba(194, 65, 12, 0.16)"
      },
      button: {
        variant: "SOFT",
        backgroundColor: "#C2410C",
        textColor: WHITE,
        borderColor: "#C2410C",
        borderWidth: THIN_BORDER,
        borderRadius: "12px",
        hoverBackgroundColor: "#9A3412",
        hoverTextColor: WHITE,
        hoverBorderColor: "#9A3412",
        hoverScale: 1.02
      },
      avatar: { borderRadius: "16px", borderWidth: "2px", borderColor: "#EA580C" },
      animation: { enabled: true, type: "FADE", durationMs: 260 },
      backgroundMedia: {
        type: "GRADIENT",
        url: "linear-gradient(155deg, #FFEDD5 0%, #FFF7ED 55%, #FEF3C7 100%)",
        opacity: 1,
        blur: 0
      },
      customCssVariables: {}
    }
  },
  {
    _id: "glass-aurora",
    name: "Glass Aurora",
    description: "Profundidad oceánica teal con tarjetas translúcidas y botones cápsula",
    category: "CREATOR",
    isPremium: true,
    previewImageUrl: "https://assets.symbiolink.io/templates/glass-aurora-preview.webp",
    tokens: {
      global: { fontFamily: "Plus Jakarta Sans, sans-serif", backgroundColor: "#042F2E", textColor: "#ECFDF5", accentColor: "#2DD4BF" },
      card: {
        backgroundColor: "#0F3D3E",
        textColor: "#ECFDF5",
        borderWidth: THIN_BORDER,
        borderColor: "#2DD4BF",
        borderRadius: "18px",
        shadow: "0 10px 24px -8px rgba(45, 212, 191, 0.25)"
      },
      button: {
        variant: "GHOST",
        backgroundColor: "#115E59",
        textColor: "#F0FDFA",
        borderColor: "#5EEAD4",
        borderWidth: THIN_BORDER,
        borderRadius: PILL_RADIUS,
        hoverBackgroundColor: "#2DD4BF",
        hoverTextColor: "#042F2E",
        hoverBorderColor: "#2DD4BF",
        hoverScale: 1.04
      },
      avatar: { borderRadius: PILL_RADIUS, borderWidth: "3px", borderColor: "#2DD4BF" },
      animation: { enabled: true, type: "SHIMMER", durationMs: 800 },
      backgroundMedia: {
        type: "GRADIENT",
        url: "linear-gradient(135deg, #042F2E 0%, #0F172A 55%, #164E63 100%)",
        opacity: 1,
        blur: 0
      },
      customCssVariables: {}
    }
  },
  {
    _id: "studio-mono",
    name: "Studio Mono",
    description: "Arquitectura monocromática brutalista con bordes marcados y alto rigor",
    category: "PROFESSIONAL",
    isPremium: true,
    previewImageUrl: "https://assets.symbiolink.io/templates/studio-mono-preview.webp",
    tokens: {
      global: { fontFamily: SANS_FONT, backgroundColor: "#F4F4F5", textColor: "#09090B", accentColor: "#18181B" },
      card: {
        backgroundColor: WHITE,
        textColor: "#09090B",
        borderWidth: "2px",
        borderColor: "#18181B",
        borderRadius: "4px",
        shadow: "4px 4px 0 0 #18181B"
      },
      button: {
        variant: "SOLID",
        backgroundColor: "#18181B",
        textColor: "#FAFAFA",
        borderColor: "#18181B",
        borderWidth: "2px",
        borderRadius: "4px",
        hoverBackgroundColor: "#3F3F46",
        hoverTextColor: "#FAFAFA",
        hoverBorderColor: "#3F3F46",
        hoverScale: 1.01
      },
      avatar: { borderRadius: "8px", borderWidth: "2px", borderColor: "#18181B" },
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
