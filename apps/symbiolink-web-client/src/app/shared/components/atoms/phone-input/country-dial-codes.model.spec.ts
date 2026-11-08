import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  COUNTRY_DIAL_CODES,
  DEFAULT_PHONE_VALUE,
  findDialCode,
  flagFileFor,
  toE164,
} from './country-dial-codes.model';

const FLAGS_DIR = join(process.cwd(), 'public', 'assets', 'flags');
const MIN_COUNTRIES = 230;

describe('COUNTRY_DIAL_CODES', () => {
  it('Given the dataset, When inspected, Then it covers the world with valid unique ISO codes', () => {
    const isoCodes = COUNTRY_DIAL_CODES.map((country) => country.iso2);

    expect(COUNTRY_DIAL_CODES.length).toBeGreaterThanOrEqual(MIN_COUNTRIES);
    expect(new Set(isoCodes).size).toBe(isoCodes.length);
    expect(isoCodes.every((iso2) => /^[A-Z]{2}$/.test(iso2))).toBe(true);
  });

  it('Given the dataset, When inspected, Then every dial code is 1 to 4 digits', () => {
    expect(COUNTRY_DIAL_CODES.every((country) => /^\d{1,4}$/.test(country.dialCode))).toBe(true);
  });

  it('Given the dataset, When checked against disk, Then every country has a flag svg', () => {
    const missing = COUNTRY_DIAL_CODES.filter(
      (country) => !existsSync(join(FLAGS_DIR, `${flagFileFor(country.iso2)}.svg`)),
    );

    expect(missing.map((country) => country.iso2)).toEqual([]);
  });

  it.each([
    ['BO', '591'],
    ['AR', '54'],
    ['US', '1'],
    ['ES', '34'],
  ])('Given %s, When its dial code is looked up, Then it is %s', (iso2, dialCode) => {
    expect(findDialCode(iso2)).toBe(dialCode);
  });

  it('Given an unknown country, When its dial code is looked up, Then it is empty', () => {
    expect(findDialCode('ZZ')).toBe('');
  });
});

describe('toE164', () => {
  it('Given a Bolivian number, When converted, Then it is prefixed with +591', () => {
    expect(toE164({ iso2: 'BO', nationalNumber: '71234567' })).toBe('+59171234567');
  });

  it('Given an empty national number, When converted, Then it is empty', () => {
    expect(toE164({ iso2: 'BO', nationalNumber: '' })).toBe('');
  });

  it('Given the default value, When read, Then it is Bolivia with no number', () => {
    expect(DEFAULT_PHONE_VALUE).toEqual({ iso2: 'BO', nationalNumber: '' });
  });
});
