import { describe, expect, it } from 'vitest';
import { apiPath, isAuthEntryPoint, isPublicApiRequest } from './public-routes';

describe('apiPath', () => {
  it.each([
    ['/api/v1/plans/me', '/api/v1', '/plans/me'],
    ['/api/v1/plans/me?x=1', '/api/v1', '/plans/me'],
    ['http://localhost:3000/api/v1/profiles', 'http://localhost:3000/api/v1', '/profiles'],
  ])('Given %s, When the base is %s, Then the path is %s', (url, base, expected) => {
    expect(apiPath(url, base)).toBe(expected);
  });

  it.each([
    ['https://other.example/api/v1/plans/me', '/api/v1'],
    ['/api/v10/plans', '/api/v1'],
    ['/assets/logo.svg', '/api/v1'],
  ])('Given the foreign url %s, When the base is %s, Then it is not an api call', (url, base) => {
    expect(apiPath(url, base)).toBeUndefined();
  });
});

describe('isPublicApiRequest', () => {
  it.each([
    ['POST', '/auth/register'],
    ['POST', '/auth/login'],
    ['POST', '/auth/refresh'],
    ['POST', '/analytics/visits'],
    ['GET', '/public/profiles/valeria.arch'],
    ['GET', '/link-sources'],
  ])('Given %s %s, When checked, Then it is public', (method, path) => {
    expect(isPublicApiRequest(method, path)).toBe(true);
  });

  it.each([
    ['POST', '/auth/logout'],
    ['GET', '/plans/me'],
    ['POST', '/profiles'],
    ['GET', '/auth/login'],
    ['POST', '/public/profiles/x'],
    ['GET', '/public/profiles'],
  ])('Given %s %s, When checked, Then it is private', (method, path) => {
    expect(isPublicApiRequest(method, path)).toBe(false);
  });

  it('Given the auth entry points, When checked, Then logout is not one of them', () => {
    expect(isAuthEntryPoint('/auth/login')).toBe(true);
    expect(isAuthEntryPoint('/auth/logout')).toBe(false);
    expect(isAuthEntryPoint('/plans/me')).toBe(false);
  });
});
