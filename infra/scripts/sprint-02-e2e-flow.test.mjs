import assert from "node:assert/strict";
import { inflateSync } from "node:zlib";
import { describe, it } from "node:test";
import * as flow from "./sprint-02-e2e-flow.mjs";

const ACCOUNT = "11111111-1111-4111-8111-111111111111";
const PROFILE = "22222222-2222-4222-8222-222222222222";
const HASH = "a".repeat(64);
const goodUpload = (overrides = {}) => ({
  deduplicated: false,
  profileId: PROFILE,
  mimeType: "image/webp",
  urlExpiresInSeconds: 900,
  path: `/${ACCOUNT}/${PROFILE}/${HASH}.webp`,
  url: "http://minio:9000/b/k?X-Amz-Expires=900&X-Amz-Signature=x",
  sizeBytes: 300,
  ...overrides,
});
const expected = { accountId: ACCOUNT, profileId: PROFILE, deduplicated: false };

function readChunks(png) {
  const chunks = [];
  for (let offset = 8; offset < png.length; ) {
    const length = png.readUInt32BE(offset);
    chunks.push({ type: png.toString("ascii", offset + 4, offset + 8), data: png.subarray(offset + 8, offset + 8 + length), crc: png.readUInt32BE(offset + 8 + length) });
    offset += 12 + length;
  }
  return chunks;
}

describe("parseArgs", () => {
  it("accepts the Sprint 01 flags and --strict-pending", () => {
    const options = flow.parseArgs(["--api", "http://gw:3000", "--skip-docker-evidence", "--strict-pending"]);
    assert.equal(options.api, "http://gw:3000");
    assert.equal(options.dockerEvidence, false);
    assert.equal(options.strictPending, true);
  });
  it("defaults to non strict and rejects unknown flags", () => {
    assert.equal(flow.parseArgs([]).strictPending, false);
    assert.throws(() => flow.parseArgs(["--nope"]), /desconocido/);
  });
});

describe("buildPng", () => {
  it("builds a valid RGBA PNG: signature, IHDR, decodable IDAT, IEND and correct CRCs", () => {
    const png = flow.buildPng({ width: 5, height: 3, rgb: [10, 20, 30], alpha: 99 });
    assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const chunks = readChunks(png);
    assert.deepEqual(chunks.map((chunk) => chunk.type), ["IHDR", "IDAT", "IEND"]);
    assert.deepEqual([chunks[0].data.readUInt32BE(0), chunks[0].data.readUInt32BE(4), chunks[0].data[9]], [5, 3, 6]);
    const pixels = inflateSync(chunks[1].data);
    assert.equal(pixels.length, 3 * flow.pixelBytesPerRow(5));
    assert.deepEqual([...pixels.subarray(1, 5)], [10, 20, 30, 99]);
  });
  it("uses a CRC that matches the PNG spec for IEND (AE 42 60 82)", () => {
    assert.equal(readChunks(flow.buildPng({ width: 1, height: 1, rgb: [0, 0, 0] })).at(-1).crc, 0xae426082);
  });
});

describe("fixtures", () => {
  it("animatedGif is a GIF89a with three frames", () => {
    const gif = flow.animatedGif();
    assert.equal(gif.subarray(0, 6).toString("ascii"), "GIF89a");
    const frames = [...gif].filter((byte, index) => byte === 0x21 && gif[index + 1] === 0xf9).length;
    assert.equal(frames, 3);
  });
  it("oversizedPng is larger than the upload limit", () => {
    assert.ok(flow.oversizedPng().length > flow.MAX_UPLOAD_BYTES);
  });
  it("buildUploadForm sets only the fields it is given", () => {
    const form = flow.buildUploadForm({ bytes: Buffer.from("x"), filename: "a.png", category: "avatar", profileId: PROFILE });
    assert.equal(form.get("category"), "avatar");
    assert.equal(form.get("profileId"), PROFILE);
    assert.equal(form.get("file").name, "a.png");
    assert.equal(flow.buildUploadForm({ bytes: Buffer.from("x"), filename: "a.png" }).has("category"), false);
  });
});

describe("assertUuid", () => {
  it("accepts a UUID and returns it", () => assert.equal(flow.assertUuid(ACCOUNT, "cuenta"), ACCOUNT));
  it("rejects anything else, including SQL-looking text", () => {
    for (const bad of [undefined, "", "abc", `${ACCOUNT}'; DROP TABLE x;--`]) assert.throws(() => flow.assertUuid(bad, "cuenta"), /UUID/);
  });
});

describe("assertUploadResponse", () => {
  it("returns the object key without the leading slash", () => {
    assert.equal(flow.assertUploadResponse(goodUpload(), expected), `${ACCOUNT}/${PROFILE}/${HASH}.webp`);
  });
  it("checks the deduplicated flag", () => {
    assert.throws(() => flow.assertUploadResponse(goodUpload({ deduplicated: true }), expected), /deduplicated/);
  });
  it("rejects a path of another account, a non-webp path or a short hash", () => {
    for (const path of [`/${PROFILE}/${PROFILE}/${HASH}.webp`, `/${ACCOUNT}/${PROFILE}/${HASH}.png`, `/${ACCOUNT}/${PROFILE}/abc.webp`]) {
      assert.throws(() => flow.assertUploadResponse(goodUpload({ path }), expected), /path invalido/);
    }
  });
  it("rejects a URL that is not a 15 minute presigned one", () => {
    assert.throws(() => flow.assertUploadResponse(goodUpload({ url: "http://x/y" }), expected), /prefirmada/);
  });
  it("rejects a wrong mime type, ttl, profile or empty size", () => {
    for (const bad of [{ mimeType: "image/png" }, { urlExpiresInSeconds: 60 }, { profileId: ACCOUNT }, { sizeBytes: 0 }]) {
      assert.throws(() => flow.assertUploadResponse(goodUpload(bad), expected));
    }
  });
});

describe("describeOversizeOutcome", () => {
  it("accepts a 413 problem", () => {
    assert.match(flow.describeOversizeOutcome({ status: 413, body: { code: "ERR_PAYLOAD_TOO_LARGE_413" } }), /413/);
  });
  it("accepts the connection being cut before the 413 is read", () => {
    assert.match(flow.describeOversizeOutcome({ networkError: "EPIPE" }), /EPIPE/);
  });
  it("rejects a success or another error", () => {
    assert.throws(() => flow.describeOversizeOutcome({ status: 201, body: {} }), /413/);
    assert.throws(() => flow.describeOversizeOutcome({ status: 413, body: { code: "OTHER" } }), /code/);
  });
});

describe("storage evidence", () => {
  const key = (n) => `${ACCOUNT}/${PROFILE}/${String(n).repeat(64)}.webp`;
  const object = (n, extra = {}) => ({ key: key(n), contentType: "image/webp", webp: true, animated: false, ...extra });
  const evidence = (overrides = {}) => ({ objects: [object(1), object(2, { animated: true })], presignedStatus: 200, anonymousStatus: 403, ...overrides });
  const wanted = { uploadedKeys: new Set([key(1), key(2)]), animatedKey: key(2) };

  it("parses the last line of the container output", () => {
    assert.deepEqual(flow.parseStorageEvidence(`warning\n${JSON.stringify({ a: 1 })}\n`), { a: 1 });
    assert.throws(() => flow.parseStorageEvidence("no json"), /no es JSON/);
  });
  it("accepts exactly the uploaded objects, WebP, one animated, private bucket", () => {
    assert.doesNotThrow(() => flow.assertStorageEvidence(evidence(), wanted));
  });
  it("fails on extra objects (dedup broken), missing ones, wrong type or a public bucket", () => {
    assert.throws(() => flow.assertStorageEvidence(evidence({ objects: [object(1), object(2, { animated: true }), object(3)] }), wanted), /objetos en el bucket/);
    assert.throws(() => flow.assertStorageEvidence(evidence({ objects: [object(1), object(9, { animated: true })] }), wanted), /falta el objeto/);
    assert.throws(() => flow.assertStorageEvidence(evidence({ objects: [object(1, { contentType: "image/png" }), object(2, { animated: true })] }), wanted), /Content-Type/);
    assert.throws(() => flow.assertStorageEvidence(evidence({ objects: [object(1), object(2)] }), wanted), /animado/);
    assert.throws(() => flow.assertStorageEvidence(evidence({ anonymousStatus: 200 }), wanted), /acceso anonimo/);
    assert.throws(() => flow.assertStorageEvidence(evidence({ presignedStatus: 403 }), wanted), /prefirmada/);
  });
});

describe("database evidence", () => {
  it("builds a query only for a valid account id", () => {
    assert.match(flow.mediaRowsSql(ACCOUNT), new RegExp(`account_id = '${ACCOUNT}'`));
    assert.throws(() => flow.mediaRowsSql("1' OR '1'='1"), /UUID/);
  });
  it("checks rows, distinct profiles and the stored mime type from psql -tA", () => {
    assert.doesNotThrow(() => flow.assertMediaRows("4|2|image/webp|image/webp\n", { rows: 4, profiles: 2 }));
    assert.throws(() => flow.assertMediaRows("5|2|image/webp|image/webp", { rows: 4, profiles: 2 }), /filas/);
    assert.throws(() => flow.assertMediaRows("4|1|image/webp|image/webp", { rows: 4, profiles: 2 }), /perfiles/);
    assert.throws(() => flow.assertMediaRows("4|2|image/gif|image/webp", { rows: 4, profiles: 2 }), /mime_type/);
  });
});

describe("sprint-02 domain assertions", () => {
  it("assertCreatedLinks validates list of active links", () => {
    const links = [
      { id: "11111111-1111-4111-8111-111111111111", active: true },
      { id: "22222222-2222-4222-8222-222222222222", isActive: true },
    ];
    flow.assertCreatedLinks(links, 2);
    assert.throws(() => flow.assertCreatedLinks(links, 3), /cantidad/);
  });

  it("assertPublicProfile validates public username, links and expected subtitles", () => {
    const profile = {
      username: "seba",
      links: [{ id: "link-1", subtitle: "Recurso oficial 1" }],
    };
    flow.assertPublicProfile(profile, "seba");
    flow.assertPublicProfile(profile, "seba", ["Recurso oficial 1"]);
    assert.throws(() => flow.assertPublicProfile(profile, "other"), /username/);
    assert.throws(
      () => flow.assertPublicProfile(profile, "seba", ["Otro subtitulo"]),
      /subtitulo/,
    );
  });

  it("assertDashboardAnalytics validates rollups", () => {
    const dashboard = { profileId: PROFILE, todayVisits: 1, totalVisits: 1, todayClicks: 0, totalClicks: 0, links: [] };
    flow.assertDashboardAnalytics(dashboard, PROFILE);
    assert.throws(() => flow.assertDashboardAnalytics({ ...dashboard, totalVisits: 0 }, PROFILE), /visitas/);
  });

  it("authed helper extracts accessToken into token property", () => {
    const ctx = { tokens: { accessToken: "jwt.token.here" } };
    assert.deepEqual(flow.authed(ctx), { token: "jwt.token.here" });
  });

  it("buildRequestOptions configures headers, authorization and manual redirect", () => {
    const options = flow.buildRequestOptions({
      method: "GET",
      token: "secret-token",
      redirect: "manual",
    });
    assert.equal(options.method, "GET");
    assert.equal(options.headers.authorization, "Bearer secret-token");
    assert.equal(options.redirect, "manual");
  });

  it("buildRequestOptions defaults to redirect follow and serializes JSON body", () => {
    const options = flow.buildRequestOptions({
      method: "POST",
      body: { title: "Test Link" },
    });
    assert.equal(options.headers["content-type"], "application/json");
    assert.equal(options.body, JSON.stringify({ title: "Test Link" }));
    assert.equal(options.redirect, "follow");
  });
});
