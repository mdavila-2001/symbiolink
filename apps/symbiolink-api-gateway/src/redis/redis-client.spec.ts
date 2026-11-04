import { tlsOptionsFor } from './redis-client.js';

describe('tlsOptionsFor', () => {
  it('sends the host name as SNI for rediss URLs', () => {
    expect(tlsOptionsFor('rediss://default:pw@redis.example.dev:6379')).toEqual(
      { servername: 'redis.example.dev' },
    );
  });

  it('keeps plain redis URLs without TLS', () => {
    expect(tlsOptionsFor('redis://localhost:6379')).toBeUndefined();
  });
});
