// Suite de verificacion de seguridad y estructura de NeonDB (5 bases) y MongoDB Atlas.
// Uso: npm --prefix infra/scripts run db:verify   (exit != 0 si algo falla)
// Toda sonda que escribe se revierte (ROLLBACK / deleteMany) aunque una asercion falle.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { MongoClient } from "mongodb";
import pg from "pg";
import {
  MONGO_ENV,
  SERVICES,
  appUserName,
  appUserUrl,
  assertTargets,
  requireEnv
} from "./database-env.mjs";

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const UUID_DEFAULT = /^(extensions\.)?gen_random_uuid\(\)$/;
const HEX_COLOR = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{8})$/;
const INSUFFICIENT_PRIVILEGE = "42501";
const DOCUMENT_VALIDATION_FAILURE = 121;
const OUTBOX_TTL_SECONDS = 604800;
const VALID_PROBE_ID = "verify-probe";
const INVALID_SLUG_PROBE_ID = "Bad Slug";

const FOUNDATIONAL_THEMES = {
  minimal: { category: "MINIMAL", isPremium: false },
  dark: { category: "DARK", isPremium: false },
  creator: { category: "CREATOR", isPremium: true },
  professional: { category: "PROFESSIONAL", isPremium: true }
};

async function connectPostgres(connectionString) {
  const client = new pg.Client({ connectionString });
  await client.connect();
  return client;
}

const domainSchema = (service) => Object.keys(service.tables)[0];
const allSchemas = (service) => Object.keys(service.tables);

// ---------------------------------------------------------------- PostgreSQL

function registerStructureTests({ service, ctx }) {
  it("Given the migration, When listing schemas, Then service schemas and extensions exist and public has no tables", async () => {
    const { rows } = await ctx.owner.query("SELECT schema_name FROM information_schema.schemata");
    const names = rows.map((row) => row.schema_name);
    for (const schema of [...allSchemas(service), "extensions"]) {
      assert.ok(names.includes(schema), `falta el esquema ${schema}`);
    }
    const publicTables = await ctx.owner.query("SELECT count(*)::int AS total FROM pg_tables WHERE schemaname = 'public'");
    assert.equal(publicTables.rows[0].total, 0);
  });

  it("Given the migration, When listing tables, Then every expected table exists in its schema", async () => {
    for (const [schema, expected] of Object.entries(service.tables)) {
      const { rows } = await ctx.owner.query(
        "SELECT table_name FROM information_schema.tables WHERE table_schema = $1",
        [schema]
      );
      const found = rows.map((row) => row.table_name);
      for (const table of expected) {
        assert.ok(found.includes(table), `falta ${schema}.${table}`);
      }
    }
  });

  it("Given pgcrypto in extensions, When calling extensions.gen_random_uuid(), Then it returns a UUID v4", async () => {
    const extension = await ctx.owner.query(
      "SELECT n.nspname FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace WHERE e.extname = 'pgcrypto'"
    );
    assert.equal(extension.rows[0]?.nspname, "extensions");
    const { rows } = await ctx.owner.query("SELECT extensions.gen_random_uuid()::text AS id");
    assert.match(rows[0].id, UUID_V4);
  });

  it("Given the owner connection, When reading id column defaults, Then all use gen_random_uuid()", async () => {
    const { rows } = await ctx.owner.query(
      "SELECT table_name, column_default FROM information_schema.columns WHERE table_schema = ANY($1) AND column_name = 'id'",
      [allSchemas(service)]
    );
    assert.ok(rows.length > 0, "no hay columnas id");
    for (const row of rows) {
      assert.match(row.column_default ?? "", UUID_DEFAULT, `default invalido en ${row.table_name}`);
    }
  });
}

function registerSecurityTests({ service, ctx }) {
  it("Given the app user, When creating a table in public, Then PostgreSQL denies it with 42501", async () => {
    try {
      await assert.rejects(
        () => ctx.app.query("CREATE TABLE public.security_probe (id int)"),
        (error) => error.code === INSUFFICIENT_PRIVILEGE
      );
    } finally {
      await ctx.owner.query("DROP TABLE IF EXISTS public.security_probe");
    }
  });

  it("Given the app user, When creating a table in its own schema, Then DDL is denied with 42501", async () => {
    const schema = domainSchema(service);
    try {
      await assert.rejects(
        () => ctx.app.query(`CREATE TABLE ${schema}.security_probe (id int)`),
        (error) => error.code === INSUFFICIENT_PRIVILEGE
      );
    } finally {
      await ctx.owner.query(`DROP TABLE IF EXISTS ${schema}.security_probe`);
    }
  });

  it("Given the app user, When reading search_path, Then it resolves service schemas then extensions", async () => {
    const { rows } = await ctx.app.query("SHOW search_path");
    const expected = [...allSchemas(service), "extensions"].join(",");
    assert.equal(rows[0].search_path.replaceAll(" ", ""), expected);
  });
}

function registerUuidTests({ service, ctx }) {
  it("Given the app user, When inserting without id, Then the engine generates a UUID v4", async () => {
    await ctx.app.query("BEGIN");
    try {
      const { rows } = await ctx.app.query(service.probeInsert);
      assert.match(rows[0].id, UUID_V4);
    } finally {
      await ctx.app.query("ROLLBACK");
    }
  });
}

function registerPostgresSuite(service) {
  const ctx = { owner: null, app: null };
  before(async () => {
    const ownerUrl = requireEnv(service.envVar);
    ctx.owner = await connectPostgres(ownerUrl);
    ctx.app = await connectPostgres(appUserUrl(service, ownerUrl));
  });
  after(async () => {
    await Promise.all([ctx.owner?.end(), ctx.app?.end()]);
  });
  const scope = { service, ctx };
  registerStructureTests(scope);
  registerSecurityTests(scope);
  registerUuidTests(scope);
}

// ------------------------------------------------------------------- MongoDB

function validTemplate(id) {
  const now = new Date();
  return {
    _id: id,
    name: "Verify Probe",
    category: "MINIMAL",
    isPremium: false,
    active: false,
    version: 1,
    tokens: {
      global: { fontFamily: "Inter", backgroundColor: "#FFFFFF", textColor: "#111827", accentColor: "#2563EB" },
      card: { backgroundColor: "#FFFFFF", textColor: "#111827", borderWidth: "1px", borderColor: "#E5E7EB", borderRadius: "8px" },
      button: {
        variant: "SOLID",
        backgroundColor: "#111827",
        textColor: "#FFFFFF",
        borderRadius: "8px",
        hoverBackgroundColor: "#1F2937",
        hoverTextColor: "#FFFFFF"
      },
      avatar: { borderRadius: "9999px", borderWidth: "2px", borderColor: "#E5E7EB" },
      animation: { enabled: false, type: "NONE", durationMs: 0 }
    },
    createdAt: now,
    updatedAt: now
  };
}

function invalidVariant(change) {
  const document = validTemplate(VALID_PROBE_ID);
  if (change.path === "_id") {
    document._id = change.value;
    return document;
  }
  const keys = change.path.split(".");
  const field = keys.pop();
  keys.reduce((node, key) => node[key], document)[field] = change.value;
  return document;
}

function collectColors(node, found = []) {
  for (const [key, value] of Object.entries(node)) {
    if (key === "customCssVariables") {
      continue;
    }
    if (value && typeof value === "object") {
      collectColors(value, found);
    } else if (key.endsWith("Color")) {
      found.push(value);
    }
  }
  return found;
}

const INVALID_CHANGES = [
  { path: "tokens.global.backgroundColor", value: "color_invalido" },
  { path: "tokens.card.backgroundColor", value: "rojo" },
  { path: "tokens.button.hoverTextColor", value: "#12345" },
  { path: "_id", value: INVALID_SLUG_PROBE_ID }
];

function registerValidatorTests(ctx) {
  it("Given the templates collection, When reading its options, Then a $jsonSchema validator is active", async () => {
    const [info] = await ctx.db.listCollections({ name: "templates" }).toArray();
    assert.ok(info?.options?.validator?.$jsonSchema, "templates sin validador $jsonSchema");
  });

  for (const change of INVALID_CHANGES) {
    it(`Given an invalid ${change.path}, When inserting a template, Then MongoDB rejects it (Document failed validation)`, async () => {
      const templates = ctx.db.collection("templates");
      try {
        await assert.rejects(
          () => templates.insertOne(invalidVariant(change)),
          (error) => error.code === DOCUMENT_VALIDATION_FAILURE && /Document failed validation/.test(error.message)
        );
      } finally {
        await templates.deleteMany({ _id: { $in: [VALID_PROBE_ID, INVALID_SLUG_PROBE_ID] } });
      }
    });
  }

  it("Given a well-formed template, When inserting it, Then the validator accepts it", async () => {
    const templates = ctx.db.collection("templates");
    try {
      const result = await templates.insertOne(validTemplate(VALID_PROBE_ID));
      assert.equal(result.insertedId, VALID_PROBE_ID);
    } finally {
      await templates.deleteOne({ _id: VALID_PROBE_ID });
    }
  });
}

function registerOutboxTests(ctx) {
  it("Given template_outbox, When inspecting indexes, Then publishedAt has a 7-day TTL", async () => {
    const indexes = await ctx.db.collection("template_outbox").indexes();
    const ttl = indexes.find((index) => index.key.publishedAt === 1);
    assert.equal(ttl?.expireAfterSeconds, OUTBOX_TTL_SECONDS);
  });

  it("Given template_outbox, When inspecting indexes, Then eventId is unique", async () => {
    const indexes = await ctx.db.collection("template_outbox").indexes();
    assert.equal(indexes.find((index) => index.key.eventId === 1)?.unique, true);
  });

  it("Given pending events, When the relay queries publishedAt null sorted by createdAt, Then the partial index is used", async () => {
    const outbox = ctx.db.collection("template_outbox");
    const indexes = await outbox.indexes();
    const partial = indexes.find((index) => index.name === "idx_outbox_pending_relay");
    assert.deepEqual(partial?.partialFilterExpression, { publishedAt: null });
    const plan = await outbox.find({ publishedAt: null }).sort({ createdAt: 1 }).explain("queryPlanner");
    assert.match(JSON.stringify(plan.queryPlanner.winningPlan), /idx_outbox_pending_relay/);
  });
}

function registerSeedTests(ctx) {
  it("Given the seed, When querying foundational themes, Then exactly the 4 expected documents exist", async () => {
    const ids = Object.keys(FOUNDATIONAL_THEMES);
    const found = await ctx.db.collection("templates").find({ _id: { $in: ids } }).toArray();
    assert.deepEqual(found.map((doc) => doc._id).sort(), [...ids].sort());
    for (const doc of found) {
      assert.deepEqual(
        { category: doc.category, isPremium: doc.isPremium },
        FOUNDATIONAL_THEMES[doc._id]
      );
    }
  });

  it("Given the seeded themes, When reading color tokens, Then every color is a hex value", async () => {
    const docs = await ctx.db.collection("templates").find({ _id: { $in: Object.keys(FOUNDATIONAL_THEMES) } }).toArray();
    for (const doc of docs) {
      for (const color of collectColors(doc.tokens)) {
        assert.match(color, HEX_COLOR, `${doc._id}: color invalido ${color}`);
      }
    }
  });
}

function registerMongoSuite() {
  const ctx = { client: null, db: null };
  before(async () => {
    ctx.client = new MongoClient(requireEnv(MONGO_ENV));
    await ctx.client.connect();
    ctx.db = ctx.client.db();
  });
  after(async () => {
    await ctx.client?.close();
  });
  registerValidatorTests(ctx);
  registerOutboxTests(ctx);
  registerSeedTests(ctx);
}

// -------------------------------------------------------------------- entrada

console.log("Destinos:");
assertTargets();

for (const service of SERVICES) {
  describe(`PostgreSQL ${service.name} (${appUserName(service)})`, () => registerPostgresSuite(service));
}
describe("MongoDB symbiolink_template_db", registerMongoSuite);
