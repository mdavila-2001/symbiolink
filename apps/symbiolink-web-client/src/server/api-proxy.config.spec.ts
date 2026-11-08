// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { DEFAULT_API_GATEWAY_URL, readGatewayUrl } from './api-proxy.config';

describe('readGatewayUrl', () => {
  it('uses the local gateway when the variable is missing', () => {
    expect(readGatewayUrl({})).toBe(DEFAULT_API_GATEWAY_URL);
  });

  it('uses the local gateway when the variable is blank', () => {
    expect(readGatewayUrl({ API_GATEWAY_URL: '   ' })).toBe(DEFAULT_API_GATEWAY_URL);
  });

  it('keeps the configured url and strips trailing slashes', () => {
    expect(readGatewayUrl({ API_GATEWAY_URL: ' http://api-gateway:3000// ' })).toBe('http://api-gateway:3000');
  });
});
