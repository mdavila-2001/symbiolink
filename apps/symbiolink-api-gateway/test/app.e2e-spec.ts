import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { RATE_LIMIT_COUNTER, type RateLimitCounter } from './../src/rate-limit/redis-rate-limit-counter.js';

const ALLOWED_ORIGIN = 'http://localhost:4200';
const EVIL_ORIGIN = 'http://evil.test';
const RATE_LIMIT = 60;

function inMemoryCounter(): RateLimitCounter {
  let count = 0;
  return { hit: async () => ({ count: ++count, retryAfterSeconds: 42 }) };
}

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    process.env.CORS_ALLOWED_ORIGINS = ALLOWED_ORIGIN;
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(RATE_LIMIT_COUNTER)
      .useValue(inMemoryCounter())
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });

  it('rejects an untrusted origin with an RFC 9457 problem', async () => {
    const response = await request(app.getHttpServer()).get('/').set('Origin', EVIL_ORIGIN).expect(403);

    expect(response.headers['content-type']).toContain('application/problem+json');
    expect(response.body).toMatchObject({ status: 403, title: 'Forbidden', instance: '/' });
  });

  it('answers a whitelisted preflight with 204 and CORS headers', async () => {
    const response = await request(app.getHttpServer()).options('/').set('Origin', ALLOWED_ORIGIN).expect(204);

    expect(response.headers['access-control-allow-origin']).toBe(ALLOWED_ORIGIN);
  });

  it('answers request 61 with 429 and Retry-After without reaching the controller', async () => {
    for (let i = 0; i < RATE_LIMIT; i++) await request(app.getHttpServer()).get('/').expect(200);

    const response = await request(app.getHttpServer()).get('/').expect(429);

    expect(response.headers['retry-after']).toBe('42');
    expect(response.headers['content-type']).toContain('application/problem+json');
    expect(response.body).toMatchObject({ status: 429, title: 'Too Many Requests' });
  });

  afterEach(async () => {
    await app.close();
  });
});
