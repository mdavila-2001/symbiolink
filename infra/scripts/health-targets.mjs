// Pure helpers for verify-health.mjs: turn environment variables into probe targets.
// Never keeps credentials: only host and port leave this module.
const DEFAULT_PORTS = {
  "redis:": 6379,
  "rediss:": 6379,
  "amqp:": 5672,
  "amqps:": 5671,
  "https:": 443,
  "http:": 80,
  "postgresql:": 5432,
  "postgres:": 5432,
  "mongodb:": 27017,
};
const SRV_SCHEME = "mongodb+srv:";

const SERVICE_DATABASES = ["identity", "profile", "plan", "payments", "media", "analytics"];

const FIXED_TARGETS = [
  { name: "redis", envVar: "REDIS_URL" },
  { name: "rabbitmq", envVar: "AMQP_URL" },
  { name: "s3", envVar: "AWS_ENDPOINT_URL_S3" },
  { name: "mongodb", envVar: "MONGODB_URI" },
];

export function endpointOf(connectionUrl) {
  const url = new URL(connectionUrl);
  if (url.protocol === SRV_SCHEME) return { host: url.hostname, srv: true };
  const port = url.port ? Number(url.port) : DEFAULT_PORTS[url.protocol];
  return { host: url.hostname, port };
}

export function buildTargets(env) {
  const databases = SERVICE_DATABASES.map((service) => ({
    name: `postgres:${service}`,
    envVar: `${service.toUpperCase()}_DATABASE_URL`,
  }));
  return [...FIXED_TARGETS, ...databases]
    .filter(({ envVar }) => env[envVar])
    .map(({ name, envVar }) => ({ name, ...endpointOf(env[envVar]) }));
}
