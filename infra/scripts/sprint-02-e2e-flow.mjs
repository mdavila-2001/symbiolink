// Logica pura del runner E2E del Sprint 02 (sin red, sin Docker, sin fs): imagenes de prueba generadas en memoria,
// formulario de subida, aserciones de la respuesta de ms-media y evidencia de MinIO y Postgres.
// Reutiliza argumentos, aserciones y formato de informe del Sprint 01. El driver con efectos vive en
// verify-sprint-02-e2e.mjs; aqui todo se prueba con node:test.
import { deflateSync } from "node:zlib";
import * as base from "./sprint-01-e2e-flow.mjs";

export { EXIT_FAIL, EXIT_OK, EXIT_PRECONDITION, OUTCOME, exitCodeFor, expectEqual, expectStatus, formatStepLine, summarize } from "./sprint-01-e2e-flow.mjs";

export const UPLOAD_PATH = "/media/upload";
export const STRICT_PENDING_FLAG = "--strict-pending";
export const PRESIGNED_TTL_SECONDS = 900;
export const MEDIA_MIME = "image/webp";
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const DB_SERVICE = "e2e-pg";
export const MEDIA_DB = "symbiolink_media_db";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const RGBA_CHANNELS = 4;
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let bit = 0; bit < 8; bit += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

/** GIF89a animado de 3 fotogramas (80x60, duraciones 50/80/120 ms, 3 bucles), generado una vez con Pillow. */
export const ANIMATED_GIF_BASE64 = "R0lGODlhUAA8AIEAAP8AAAAAAAAAAAAAACH/C05FVFNDQVBFMi4wAwEDAAAh+QQABQAAACwAAAAAUAA8AAAIcQABCBxIsKDBgwgTKlzIsKHDhxAjSpxIsaLFixgzatzIsaPHjyBDihxJsqTJkyhTqlzJsqXLlzBjypxJs6bNmzhz6tzJs6fPn0CDCh1KtKjRo0iTKl3KtKnTp1CjSp1KtarVq1izat3KtavXr2DDvgwIACH5BAEIAAEALAAAAABQADwAgQD/AAAAAAAAAAAAAAhxAAEIHEiwoMGDCBMqXMiwocOHECNKnEixosWLGDNq3Mixo8ePIEOKHEmypMmTKFOqXMmypcuXMGPKnEmzps2bOHPq3Mmzp8+fQIMKHUq0qNGjSJMqXcq0qdOnUKNKnUq1qtWrWLNq3cq1q9evYMO+DAgAIfkEAQwAAQAsAAAAAFAAPACBAAD/AAAAAAAAAAAACHEAAQgcSLCgwYMIEypcyLChw4cQI0qcSLGixYsYM2rcyLGjx48gQ4ocSbKkyZMoU6pcybKly5cwY8qcSbOmzZs4c+rcybOnz59AgwodSrSo0aNIkypdyrSp06dQo0qdSrWq1atYs2rdyrWr169gw74MCAA7";

export function parseArgs(argv) {
  const strictPending = argv.includes(STRICT_PENDING_FLAG);
  const options = base.parseArgs(argv.filter((arg) => arg !== STRICT_PENDING_FLAG));
  return { ...options, strictPending };
}

export function assertUuid(value, label) {
  if (typeof value !== "string" || !UUID.test(value)) throw new Error(`${label}: no es un UUID valido (${JSON.stringify(value)})`);
  return value;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const header = Buffer.alloc(4);
  header.writeUInt32BE(data.length);
  const trailer = Buffer.alloc(4);
  trailer.writeUInt32BE(crc32(body));
  return Buffer.concat([header, body, trailer]);
}

/** PNG RGBA de un solo color, valido y decodificable, sin dependencias. alpha 0-255. */
export function buildPng({ width, height, rgb, alpha = 255 }) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8); // 8 bits, RGBA, sin interlazado
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: width }, () => [...rgb, alpha]).flat())]);
  const pixels = Buffer.concat(Array.from({ length: height }, () => row));
  return Buffer.concat([PNG_SIGNATURE, pngChunk("IHDR", header), pngChunk("IDAT", deflateSync(pixels)), pngChunk("IEND", Buffer.alloc(0))]);
}

export const pixelBytesPerRow = (width) => 1 + width * RGBA_CHANNELS;

export function animatedGif() {
  return Buffer.from(ANIMATED_GIF_BASE64, "base64");
}

/** Archivo que supera el limite: cabecera PNG valida y relleno; solo importa el tamano. */
export function oversizedPng() {
  return Buffer.concat([PNG_SIGNATURE, Buffer.alloc(MAX_UPLOAD_BYTES + 1024 * 1024)]);
}

export function buildUploadForm({ bytes, filename, category, profileId }) {
  const form = new FormData();
  form.set("file", new Blob([bytes]), filename);
  if (category !== undefined) form.set("category", category);
  if (profileId !== undefined) form.set("profileId", profileId);
  return form;
}

const pathPattern = (accountId, profileId) => new RegExp(`^/${accountId}/${profileId}/[0-9a-f]{64}\\.webp$`);

/** Contrato de POST /api/v1/media/upload (Catalogo de contratos). Devuelve la clave del objeto, sin "/" inicial. */
export function assertUploadResponse(body, expected) {
  const { accountId, profileId, deduplicated } = expected;
  base.expectEqual(body?.deduplicated, deduplicated, "deduplicated");
  base.expectEqual(body?.profileId, profileId, "profileId");
  base.expectEqual(body?.mimeType, MEDIA_MIME, "mimeType");
  base.expectEqual(body?.urlExpiresInSeconds, PRESIGNED_TTL_SECONDS, "urlExpiresInSeconds");
  if (!pathPattern(accountId, profileId).test(body?.path ?? "")) throw new Error(`path invalido: ${JSON.stringify(body?.path)}`);
  if (!String(body?.url).includes(`X-Amz-Expires=${PRESIGNED_TTL_SECONDS}`)) throw new Error("la URL no es una prefirmada de 15 min");
  if (!(body?.sizeBytes > 0)) throw new Error("sizeBytes debe ser positivo");
  return body.path.slice(1);
}

/** Un rechazo por tamano llega como 413 o, si el servidor corta antes de leer el cuerpo, como corte de conexion. */
export function describeOversizeOutcome(outcome) {
  if (outcome.networkError !== undefined) return `conexion cortada antes de leer el 413 (${outcome.networkError})`;
  base.expectStatus(outcome, 413, "archivo sobre el limite");
  base.expectEqual(outcome.body?.code, "ERR_PAYLOAD_TOO_LARGE_413", "code");
  return "413 ERR_PAYLOAD_TOO_LARGE_413";
}

/** Se ejecuta DENTRO del contenedor ms-media (ya tiene boto3 y las credenciales del entorno). argv[1] = cuenta. */
export const STORAGE_EVIDENCE_SCRIPT = [
  "import json, os, sys, urllib.request, urllib.error, boto3",
  "from botocore.client import Config",
  "account = sys.argv[1]",
  "endpoint = os.environ['AWS_ENDPOINT_URL_S3']",
  "bucket = os.environ['AWS_STORAGE_BUCKET_NAME']",
  "s3 = boto3.client('s3', endpoint_url=endpoint, region_name=os.environ['AWS_REGION'], config=Config(signature_version='s3v4'))",
  "objects = []",
  "for item in s3.list_objects_v2(Bucket=bucket, Prefix=account + '/').get('Contents', []):",
  "    head = s3.head_object(Bucket=bucket, Key=item['Key'])",
  "    body = s3.get_object(Bucket=bucket, Key=item['Key'])['Body'].read()",
  "    objects.append({'key': item['Key'], 'contentType': head['ContentType'], 'webp': body[:4] == b'RIFF' and body[8:12] == b'WEBP', 'animated': b'ANMF' in body})",
  "def status(url):",
  "    try:",
  "        with urllib.request.urlopen(url, timeout=5) as response: return response.status",
  "    except urllib.error.HTTPError as error: return error.code",
  "first = objects[0]['key'] if objects else ''",
  "signed = s3.generate_presigned_url('get_object', Params={'Bucket': bucket, 'Key': first}, ExpiresIn=60)",
  "print(json.dumps({'objects': objects, 'presignedStatus': status(signed), 'anonymousStatus': status(endpoint.rstrip('/') + '/' + bucket + '/' + first)}))",
].join("\n");

export function parseStorageEvidence(stdout) {
  const line = stdout.trim().split(/\r?\n/).at(-1) ?? "";
  try {
    return JSON.parse(line);
  } catch {
    throw new Error(`la evidencia de almacenamiento no es JSON: ${line.slice(0, 120)}`);
  }
}

/** Cada subida valida esta en el bucket como WebP, la deduplicacion no creo extras y el bucket es privado. */
export function assertStorageEvidence(evidence, { uploadedKeys, animatedKey }) {
  const stored = new Map(evidence.objects.map((object) => [object.key, object]));
  base.expectEqual(stored.size, uploadedKeys.size, "objetos en el bucket para la cuenta");
  for (const key of uploadedKeys) {
    const object = stored.get(key);
    if (object === undefined) throw new Error(`falta el objeto ${key}`);
    base.expectEqual(object.contentType, MEDIA_MIME, `Content-Type de ${key.slice(-16)}`);
    base.expectEqual(object.webp, true, `firma RIFF/WEBP de ${key.slice(-16)}`);
  }
  base.expectEqual(stored.get(animatedKey)?.animated, true, "el GIF se guardo como WebP animado");
  base.expectEqual(evidence.presignedStatus, 200, "descarga con URL prefirmada");
  base.expectEqual(evidence.anonymousStatus, 403, "acceso anonimo al objeto");
}

export function mediaRowsSql(accountId) {
  assertUuid(accountId, "account_id");
  return `SELECT count(*), count(DISTINCT profile_id), min(mime_type), max(mime_type) FROM media_core.media_assets WHERE account_id = '${accountId}'`;
}

/** Salida de psql -tA: "4|2|image/webp|image/webp". */
export function assertMediaRows(stdout, { rows, profiles }) {
  const [count, distinctProfiles, minMime, maxMime] = stdout.trim().split("|");
  base.expectEqual(Number(count), rows, "filas en media_assets");
  base.expectEqual(Number(distinctProfiles), profiles, "perfiles distintos");
  base.expectEqual([minMime, maxMime].join(), [MEDIA_MIME, MEDIA_MIME].join(), "mime_type almacenado");
}

export function assertCreatedLinks(links, expectedCount) {
  base.expectEqual(links.length, expectedCount, "cantidad de enlaces creados");
  for (const link of links) {
    assertUuid(link.id, "link.id");
    base.expectEqual(link.isActive ?? link.active, true, "enlace activo");
  }
}

export function assertPublicProfile(profile, expectedUsername, expectedSubtitles = []) {
  base.expectEqual(profile.username, expectedUsername, "username en perfil publico");
  base.expectEqual(Array.isArray(profile.links), true, "lista de enlaces");
  base.expectEqual(profile.links.length > 0, true, "al menos un enlace");
  if (expectedSubtitles.length > 0) {
    const actualSubtitles = profile.links.map((link) => link.subtitle ?? null);
    for (const expectedSubtitle of expectedSubtitles) {
      base.expectEqual(
        actualSubtitles.includes(expectedSubtitle),
        true,
        `subtitulo persistido en perfil publico (${expectedSubtitle})`,
      );
    }
  }
}

export function assertDashboardAnalytics(dashboard, expectedProfileId) {
  base.expectEqual(dashboard.profileId, expectedProfileId, "profileId en dashboard analitica");
  base.expectEqual(typeof dashboard.todayVisits, "number", "todayVisits es un numero");
  base.expectEqual(typeof dashboard.totalVisits, "number", "totalVisits es un numero");
  base.expectEqual(dashboard.totalVisits >= 1, true, "visitas registradas >= 1");
}

export function authed(ctx) {
  return { token: ctx.tokens?.accessToken };
}

export function buildRequestOptions({ method = "GET", token, headers = {}, body, redirect } = {}) {
  const all = { ...headers };
  if (token !== undefined) all.authorization = `Bearer ${token}`;
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  if (body !== undefined && !isForm) all["content-type"] = "application/json";
  return {
    method,
    headers: all,
    body: body === undefined || isForm ? body : JSON.stringify(body),
    redirect: redirect ?? "follow",
  };
}
