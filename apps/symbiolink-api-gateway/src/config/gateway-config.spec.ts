import { loadGatewayConfig } from './gateway-config.js';

describe('loadGatewayConfig', () => {
  it('splits and trims the allowed CORS origins', () => {
    const config = loadGatewayConfig({
      CORS_ALLOWED_ORIGINS: ' http://localhost:4200 , http://localhost:4000 ',
    });

    expect(config.corsAllowedOrigins).toEqual(['http://localhost:4200', 'http://localhost:4000']);
  });

  it('allows no origin when the variable is missing', () => {
    expect(loadGatewayConfig({}).corsAllowedOrigins).toEqual([]);
  });

  it('ignores empty entries produced by trailing commas', () => {
    const config = loadGatewayConfig({ CORS_ALLOWED_ORIGINS: 'http://a.test,,' });

    expect(config.corsAllowedOrigins).toEqual(['http://a.test']);
  });
});
