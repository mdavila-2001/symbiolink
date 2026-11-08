import { loadTemplateConfig } from './template.config.js';

describe('loadTemplateConfig', () => {
  it('returns default configuration when environment variables are omitted', () => {
    const config = loadTemplateConfig({});

    expect(config).toEqual({
      port: 3001,
      mongoUri: 'mongodb://localhost:27017/symbiolink_template_db',
      mongoDbName: 'symbiolink_template_db',
      rabbitmqUrl: 'amqp://symbiolink_svc:symbiolink-dev@localhost:5672/%2Fsymbiolink',
      rabbitmqExchange: 'symbiolink.events.topic',
      outboxPollIntervalMs: 5000,
    });
  });

  it('reads custom environment values and trims strings', () => {
    const config = loadTemplateConfig({
      PORT: '4010',
      MONGODB_URI: '  mongodb+srv://cluster.example/symbiolink_template_db  ',
      MONGODB_DB_NAME: ' custom_template_db ',
      RABBITMQ_URL: ' amqp://guest:guest@rabbitmq:5672/%2Fsymbiolink ',
      RABBITMQ_EXCHANGE: ' custom.events.topic ',
      OUTBOX_POLL_INTERVAL_MS: '1500',
    });

    expect(config).toEqual({
      port: 4010,
      mongoUri: 'mongodb+srv://cluster.example/symbiolink_template_db',
      mongoDbName: 'custom_template_db',
      rabbitmqUrl: 'amqp://guest:guest@rabbitmq:5672/%2Fsymbiolink',
      rabbitmqExchange: 'custom.events.topic',
      outboxPollIntervalMs: 1500,
    });
  });

  it('falls back to default numeric values when PORT or OUTBOX_POLL_INTERVAL_MS are invalid', () => {
    const config = loadTemplateConfig({
      PORT: '-50',
      OUTBOX_POLL_INTERVAL_MS: 'not-a-number',
      MONGODB_URI: '   ',
    });

    expect(config.port).toBe(3001);
    expect(config.outboxPollIntervalMs).toBe(5000);
    expect(config.mongoUri).toBe('mongodb://localhost:27017/symbiolink_template_db');
  });
});
