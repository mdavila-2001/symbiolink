// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { DEFAULT_API_GATEWAY_URL, readGatewayUrl, readLocalMediaOrigin } from './api-proxy.config';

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

describe('readLocalMediaOrigin', () => {
  it('returns undefined when LOCAL_MEDIA_ORIGIN is missing or blank', () => {
    expect(readLocalMediaOrigin({})).toBeUndefined();
    expect(readLocalMediaOrigin({ LOCAL_MEDIA_ORIGIN: '   ' })).toBeUndefined();
  });

  it('trims whitespace and trailing slashes when configured', () => {
    expect(readLocalMediaOrigin({ LOCAL_MEDIA_ORIGIN: ' http://minio:9000// ' })).toBe('http://minio:9000');
  });
});
