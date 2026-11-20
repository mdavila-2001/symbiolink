// Logica pura del runner E2E del Sprint 05 (sin red, sin Docker, sin fs):
// Flujo A (personalizacion avatar WebP, detalles, redes sociales + anti-IDOR),
// Flujo B (catalogo publico dinamico y sincronizacion Outbox de plantillas),
// Flujo C (analiticas CQRS UTC 7d/14d, 202 visitas, 302 redireccion y topLinks),
// Flujo D (edicion de limites de nivel ROLE_ADMIN y propagacion).
import * as base from "./sprint-01-e2e-flow.mjs";
import { assertUuid } from "./sprint-02-e2e-flow.mjs";
import { PREMIUM_THEME_ID } from "./sprint-03-e2e-flow.mjs";
import { DEFAULT_FALLBACK_THEME_ID } from "./sprint-04-e2e-flow.mjs";

export {
  DEAD_LETTER_QUEUE,
  EXIT_FAIL,
  EXIT_OK,
  EXIT_PRECONDITION,
  MAX_NOT_READY_ATTEMPTS,
  OUTCOME,
  TRANSIENT_STATUSES,
  buildRunIdentity,
  decodeJwtPayload,
  expectEqual,
  expectStatus,
  formatStepLine,
  isNotReady,
  parseArgs,
  parseRetryAfterSeconds,
} from "./sprint-01-e2e-flow.mjs";
export {
  animatedGif,
  assertUploadResponse,
  assertUuid,
  buildPng,
  buildUploadForm,
  UPLOAD_PATH,
} from "./sprint-02-e2e-flow.mjs";
export {
  assertProblem,
  PREMIUM_THEME_ID,
  PROBLEM_TEMPLATE_SELECTION,
  PRO_PLAN_CODE,
} from "./sprint-03-e2e-flow.mjs";
export {
  ALLOWED_E2E_DATABASES,
  assertDisposablePostgresIdentity,
  assertSafeDisposableEnvironment,
  buildAdminIdentity,
  DEFAULT_FALLBACK_THEME_ID,
  EXPECTED_E2E_ENV_PATH,
  EXPECTED_E2E_PG_SERVICE,
  parseSprint04QueueList,
  PROBLEM_FORBIDDEN,
  PROBLEM_UNAUTHENTICATED,
  resolveRabbitPublishConfig,
} from "./sprint-04-e2e-flow.mjs";

export const BASIC_TIER_CODE = "BASICO";
export const BASIC_MAX_PROFILES = 1;
export const BASIC_MAX_ACTIVE_LINKS = 5;
export const DEFAULT_ANALYTICS_DAYS = 7;
export const CUSTOM_ANALYTICS_DAYS = 14;
export const OVERSIZED_ANALYTICS_DAYS = 91;
export const MS_PER_DAY = 86_400_000;

export const EXPECTED_TEMPLATE_CODES = Object.freeze([DEFAULT_FALLBACK_THEME_ID, "dark", PREMIUM_THEME_ID, "professional"]);
export const SPRINT_05_FUNCTIONAL_QUEUES = Object.freeze([
  "analytics.profile-mapping.queue",
  "analytics.visits.queue",
  "analytics.clicks.queue",
  "analytics.plan-entitlements.queue",
  "profile.template-policy.queue",
  "profile.entitlements-changed.queue",
]);

export const PROBLEM_VALIDATION = "ERR_VALIDATION_422";
export const PROBLEM_PROFILE_ACCESS_DENIED = "ERR_PROFILE_ACCESS_DENIED_403";
export const PROBLEM_ANALYTICS_PERIOD_RESTRICTED = "ERR_ANALYTICS_PERIOD_RESTRICTED_403";
export const PROBLEM_IMAGE_REJECTED = "ERR_IMAGE_REJECTED_415";

function formatUtcDate(date) {
  return date.toISOString().slice(0, 10);
}

export function buildUtcDateRange(days, now = new Date()) {
  if (!Number.isInteger(days) || days < 1) {
    throw new Error(`days debe ser un entero positivo, recibido: ${days}`);
  }
  const to = formatUtcDate(now);
  const fromDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - (days - 1) * MS_PER_DAY);
  return { from: formatUtcDate(fromDate), to };
}

export function assertPublicTemplateCatalog(catalog) {
  if (!Array.isArray(catalog) || catalog.length < EXPECTED_TEMPLATE_CODES.length) {
    throw new Error(`catalogo de plantillas incompleto: ${JSON.stringify(catalog)}`);
  }
  const byId = new Map(catalog.map((item) => [item?.id, item]));
  for (const code of EXPECTED_TEMPLATE_CODES) {
    const found = byId.get(code);
    if (!found || found.active !== true || !found.tokens) {
      throw new Error(`plantilla fundacional '${code}' ausente o inactiva en /templates`);
    }
  }
}

export function assertTemplateDetail(template, expectedCode, expectedPremium) {
  base.expectEqual(template?.id, expectedCode, "template id");
  base.expectEqual(template?.isPremium, expectedPremium, `isPremium de ${expectedCode}`);
  if (!template?.tokens?.global?.backgroundColor) {
    throw new Error(`template '${expectedCode}' no incluye tokens globales`);
  }
}

function assertDailySeriesContiguous(series, expectedDays, expectedFrom, expectedTo) {
  if (!Array.isArray(series) || series.length !== expectedDays) {
    throw new Error(`dailySeries debe tener ${expectedDays} dias UTC, recibido ${series?.length ?? 0}`);
  }
  base.expectEqual(series[0]?.date, expectedFrom, "primer dia dailySeries");
  base.expectEqual(series.at(-1)?.date, expectedTo, "ultimo dia dailySeries");
  for (let i = 1; i < series.length; i += 1) {
    const prevMs = Date.parse(`${series[i - 1].date}T00:00:00Z`);
    const currMs = Date.parse(`${series[i].date}T00:00:00Z`);
    if (currMs - prevMs !== MS_PER_DAY) {
      throw new Error(`dailySeries no es contigua entre ${series[i - 1].date} y ${series[i].date}`);
    }
  }
}

function assertTopLinksOrder(topLinks, expectedTopLinkId) {
  if (!Array.isArray(topLinks) || topLinks.length === 0) {
    throw new Error("topLinks no puede estar vacio tras registrar clics");
  }
  for (let i = 1; i < topLinks.length; i += 1) {
    if (topLinks[i].clicks > topLinks[i - 1].clicks) {
      throw new Error("topLinks no esta ordenado descendentemente por clics");
    }
  }
  if (expectedTopLinkId && topLinks[0]?.linkId !== expectedTopLinkId) {
    throw new Error(`topLinks[0] esperado '${expectedTopLinkId}', recibido '${topLinks[0]?.linkId}'`);
  }
}

export function assertAnalyticsDashboard(body, expected) {
  assertUuid(body?.profileId, "analytics.profileId");
  base.expectEqual(body?.profileId, expected.profileId, "analytics profileId");
  base.expectEqual(body?.period?.from, expected.from, "analytics period.from");
  base.expectEqual(body?.period?.to, expected.to, "analytics period.to");
  if ((body?.totalVisits ?? 0) < expected.minVisits || (body?.todayVisits ?? 0) < expected.minVisits) {
    throw new Error(`visitas insuficientes en dashboard: ${JSON.stringify(body)}`);
  }
  if ((body?.totalClicks ?? 0) < expected.minClicks || (body?.todayClicks ?? 0) < expected.minClicks) {
    throw new Error(`clics insuficientes en dashboard: ${JSON.stringify(body)}`);
  }
  assertDailySeriesContiguous(body?.dailySeries, expected.expectedDays, expected.from, expected.to);
  assertTopLinksOrder(body?.topLinks, expected.topLinkId);
}

export function assertSocialLinksResponse(body, expectedProfileId, expectedLinks) {
  base.expectEqual(body?.profileId, expectedProfileId, "social-links profileId");
  const actual = body?.socialLinks ?? [];
  base.expectEqual(actual.length, expectedLinks.length, "social-links length");
  expectedLinks.forEach((item, index) => {
    base.expectEqual(actual[index]?.platform, item.platform, `socialLinks[${index}].platform`);
    base.expectEqual(actual[index]?.url, item.url, `socialLinks[${index}].url`);
  });
}

export function assertPublicProfileSprint05(profile, expected) {
  base.expectEqual(profile?.username, expected.username, "public username");
  base.expectEqual(profile?.displayName, expected.displayName, "public displayName");
  base.expectEqual(profile?.bio, expected.bio, "public bio");
  base.expectEqual(profile?.themeId ?? profile?.templateId, expected.themeId, "public themeId");
  if (expected.requireAvatar && !String(profile?.avatarUrl ?? "").trim()) {
    throw new Error("avatarUrl debe estar presente en el perfil publico tras actualizar avatar");
  }
  const actualSocials = profile?.socialLinks ?? [];
  base.expectEqual(actualSocials.length, expected.socialLinks.length, "public socialLinks length");
  expected.socialLinks.forEach((item, index) => {
    base.expectEqual(actualSocials[index]?.platform, item.platform, `public socialLinks[${index}].platform`);
    base.expectEqual(actualSocials[index]?.url, item.url, `public socialLinks[${index}].url`);
  });
}

export function assertAdminTierLimitsUpdated(body, expected) {
  base.expectEqual(body?.tier, expected.tier, "admin limits tier");
  base.expectEqual(body?.maxProfiles, expected.maxProfiles, "admin maxProfiles");
  base.expectEqual(body?.maxActiveLinks, expected.maxActiveLinks, "admin maxActiveLinks");
  if (!Number.isInteger(body?.updatedAccounts) || !Number.isInteger(body?.outboxEventsQueued)) {
    throw new Error(`contadores de cascada invalidos: ${JSON.stringify(body)}`);
  }
}

export function assertSprint05QueuesDrained(queues) {
  for (const name of SPRINT_05_FUNCTIONAL_QUEUES) {
    const queue = queues.get(name);
    if (!queue) throw new Error(`la cola funcional '${name}' no existe en RabbitMQ`);
    if (!Number.isInteger(queue.consumers) || queue.consumers < 1) {
      throw new Error(`la cola '${name}' no tiene consumidores activos`);
    }
    if (queue.messagesReady !== 0 || queue.messagesUnacknowledged !== 0 || queue.messages !== 0) {
      throw new Error(`la cola '${name}' aun tiene mensajes pendientes (${queue.messages})`);
    }
  }
  const dlq = queues.get(base.DEAD_LETTER_QUEUE);
  if (!dlq || dlq.messages !== 0) {
    throw new Error(`DLQ '${base.DEAD_LETTER_QUEUE}' ausente o con mensajes (${dlq?.messages ?? "n/a"})`);
  }
}

export function exitCodeFor(results) {
  if (!Array.isArray(results) || results.length === 0) return base.EXIT_PRECONDITION;
  if (results.some((item) => item.outcome === base.OUTCOME.FAIL)) return base.EXIT_FAIL;
  if (results.some((item) => item.outcome === base.OUTCOME.SKIP)) return base.EXIT_PRECONDITION;
  return base.EXIT_OK;
}

export function summarize(results) {
  const passed = results.filter((item) => item.outcome === base.OUTCOME.PASS).length;
  const failed = results.filter((item) => item.outcome === base.OUTCOME.FAIL).length;
  const skipped = results.filter((item) => item.outcome === base.OUTCOME.SKIP).length;
  const statusTag = exitCodeFor(results) === base.EXIT_OK ? "COMPLETO" : "INCOMPLETO/CON FALLOS";
  return {
    passed,
    failed,
    skipped,
    line: `\n${results.length} paso(s): ${passed} PASS, ${failed} FAIL, ${skipped} SKIP -> ${statusTag}.`,
  };
}
