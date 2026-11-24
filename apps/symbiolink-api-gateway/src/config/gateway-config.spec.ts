import { loadGatewayConfig } from './gateway-config.js';

describe('loadGatewayConfig', () => {
  it('splits and trims the allowed CORS origins', () => {
    const config = loadGatewayConfig({
      CORS_ALLOWED_ORIGINS: ' http://localhost:4200 , http://localhost:4000 ',
    });

    expect(config.corsAllowedOrigins).toEqual([
      'http://localhost:4200',
      'http://localhost:4000',
    ]);
  });

  it('allows no origin when the variable is missing', () => {
    expect(loadGatewayConfig({}).corsAllowedOrigins).toEqual([]);
  });

  it('ignores empty entries produced by trailing commas', () => {
    const config = loadGatewayConfig({
      CORS_ALLOWED_ORIGINS: 'http://a.test,,',
    });

    expect(config.corsAllowedOrigins).toEqual(['http://a.test']);
  });
});

describe('loadGatewayConfig rate limit and redis', () => {
  it('defaults to 60 requests per 60 seconds and 10 visits per 60 seconds', () => {
    const config = loadGatewayConfig({});

    expect(config.rateLimit).toBe(60);
    expect(config.rateLimitWindowSeconds).toBe(60);
    expect(config.visitsRateLimit).toBe(10);
    expect(config.visitsRateLimitWindowSeconds).toBe(60);
    expect(config.maxRequestBodyBytes).toBe(5_308_416);
  });

  it('reads THROTTLE_LIMIT, THROTTLE_TTL, THROTTLE_VISITS_LIMIT, THROTTLE_VISITS_TTL and REDIS_URL', () => {
    const config = loadGatewayConfig({
      THROTTLE_LIMIT: '5',
      THROTTLE_TTL: '10',
      THROTTLE_VISITS_LIMIT: '3',
      THROTTLE_VISITS_TTL: '30',
      REDIS_URL: 'redis://x:6379/0',
    });

    expect(config).toMatchObject({
      rateLimit: 5,
      rateLimitWindowSeconds: 10,
      visitsRateLimit: 3,
      visitsRateLimitWindowSeconds: 30,
      redisUrl: 'redis://x:6379/0',
    });
  });
});

describe('loadGatewayConfig services', () => {
  it('defaults to the local ports of every microservice', () => {
    expect(loadGatewayConfig({}).services).toEqual({
      identity: 'http://localhost:8081',
      profile: 'http://localhost:8082',
      plan: 'http://localhost:8000',
      payment: 'http://localhost:8083',
      media: 'http://localhost:8001',
      template: 'http://localhost:3001',
      analytics: 'http://localhost:3002',
    });
  });

  it('reads MS_*_URL and strips trailing slashes', () => {
    const config = loadGatewayConfig({
      MS_IDENTITY_URL: 'http://ms-identity:8081/',
      MS_PAYMENT_URL: 'http://ms-payment:8083/',
    });

    expect(config.services.identity).toBe('http://ms-identity:8081');
    expect(config.services.payment).toBe('http://ms-payment:8083');
  });
});

describe('loadGatewayConfig jwt', () => {
  it('reads JWT_PUBLIC_KEY_PATH and leaves it undefined when blank', () => {
    expect(
      loadGatewayConfig({ JWT_PUBLIC_KEY_PATH: '../../keys/public.key' })
        .jwtPublicKeyPath,
    ).toBe('../../keys/public.key');
    expect(
      loadGatewayConfig({ JWT_PUBLIC_KEY_PATH: '' }).jwtPublicKeyPath,
    ).toBeUndefined();
  });
});
