export const TEMPLATE_CONFIG = Symbol('TEMPLATE_CONFIG');

export const DEFAULT_TEMPLATE_PORT = 3001;
const DEFAULT_MONGO_URI = 'mongodb://localhost:27017/symbiolink_template_db';
const DEFAULT_MONGO_DB_NAME = 'symbiolink_template_db';
const DEFAULT_RABBITMQ_URL =
  'amqp://symbiolink_svc:symbiolink-dev@localhost:5672/%2Fsymbiolink';
const DEFAULT_RABBITMQ_EXCHANGE = 'symbiolink.events.topic';
const DEFAULT_OUTBOX_POLL_INTERVAL_MS = 5000;

export interface TemplateConfig {
  readonly port: number;
  readonly mongoUri: string;
  readonly mongoDbName: string;
  readonly rabbitmqUrl: string;
  readonly rabbitmqExchange: string;
  readonly outboxPollIntervalMs: number;
}

type Environment = Readonly<Record<string, string | undefined>>;

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const value = Number.parseInt(raw ?? '', 10);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

function readTrimmed(raw: string | undefined, fallback: string): string {
  const trimmed = raw?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : fallback;
}

export function loadTemplateConfig(
  env: Environment = process.env,
): TemplateConfig {
  return {
    port: parsePositiveInt(env.PORT, DEFAULT_TEMPLATE_PORT),
    mongoUri: readTrimmed(env.MONGODB_URI, DEFAULT_MONGO_URI),
    mongoDbName: readTrimmed(env.MONGODB_DB_NAME, DEFAULT_MONGO_DB_NAME),
    rabbitmqUrl: readTrimmed(env.RABBITMQ_URL, DEFAULT_RABBITMQ_URL),
    rabbitmqExchange: readTrimmed(
      env.RABBITMQ_EXCHANGE,
      DEFAULT_RABBITMQ_EXCHANGE,
    ),
    outboxPollIntervalMs: parsePositiveInt(
      env.OUTBOX_POLL_INTERVAL_MS,
      DEFAULT_OUTBOX_POLL_INTERVAL_MS,
    ),
  };
}
