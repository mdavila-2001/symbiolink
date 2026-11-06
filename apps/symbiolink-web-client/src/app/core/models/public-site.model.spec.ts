import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PUBLIC_USERNAME,
  PUBLIC_SITE_ORIGIN,
  publicProfileLabel,
  publicProfileUrl,
} from './public-site.model';

describe('public site model', () => {
  it('Given a username, When the public url is built, Then it is the origin plus the username', () => {
    expect(publicProfileUrl('ana')).toBe('https://symbiolink.io/ana');
  });

  it('Given a username, When the label is built, Then it is the host plus the username without a scheme', () => {
    expect(publicProfileLabel('ana')).toBe('symbiolink.io/ana');
  });

  it('Given the default username, When the public url is built, Then it starts with the site origin', () => {
    expect(publicProfileUrl(DEFAULT_PUBLIC_USERNAME).startsWith(`${PUBLIC_SITE_ORIGIN}/`)).toBe(true);
  });

  it('Given the default username, When read, Then it matches the demo profile route', () => {
    expect(DEFAULT_PUBLIC_USERNAME).toBe('valeria.arch');
  });
});
