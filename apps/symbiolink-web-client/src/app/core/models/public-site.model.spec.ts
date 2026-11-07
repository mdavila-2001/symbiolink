import { describe, expect, it } from 'vitest';
import { DEFAULT_PUBLIC_USERNAME, publicProfileLabel, publicProfileUrl } from './public-site.model';

describe('public-site.model', () => {
  it('Given the default username, When read, Then it is the demo profile', () => {
    expect(DEFAULT_PUBLIC_USERNAME).toBe('valeria.arch');
  });

  it('Given a username, When building the url, Then it is the https origin plus the username', () => {
    expect(publicProfileUrl('ana.dev')).toBe('https://symbiolink.io/ana.dev');
  });

  it('Given a username, When building the label, Then it omits the protocol', () => {
    expect(publicProfileLabel('ana.dev')).toBe('symbiolink.io/ana.dev');
  });
});
