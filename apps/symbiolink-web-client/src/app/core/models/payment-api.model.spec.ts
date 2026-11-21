import { describe, expect, it } from 'vitest';
import {
  detectSimulatedCardBrand,
  formatCardNumberDisplay,
  formatMinorAmount,
  normalizeCardDigits,
  SIMULATED_TEST_CARDS,
} from './payment-api.model';

describe('payment-api.model', () => {
  it.each([
    [999, 'USD', '$9.99 USD'],
    [2999, 'USD', '$29.99 USD'],
    [5, 'USD', '$0.05 USD'],
    [0, 'EUR', '$0.00 EUR'],
  ])('Given %i minor units in %s, When formatted, Then it reads %s', (minor, currency, expected) => {
    expect(formatMinorAmount(minor, currency)).toBe(expected);
  });

  it('Given a number with separators and letters, When normalised, Then only digits remain, capped at 19', () => {
    expect(normalizeCardDigits('4242-4242 abcd 4242 4242')).toBe('4242424242424242');
    expect(normalizeCardDigits('1'.repeat(25))).toHaveLength(19);
  });

  it('Given raw digits, When formatted for display, Then they are grouped by four', () => {
    expect(formatCardNumberDisplay('4242424242424242')).toBe('4242 4242 4242 4242');
    expect(formatCardNumberDisplay('42424')).toBe('4242 4');
    expect(formatCardNumberDisplay('')).toBe('');
  });

  it.each([
    ['4242424242424242', 'VISA'],
    ['5105105105105100', 'MASTERCARD'],
    ['2221000000000009', 'MASTERCARD'],
    ['378282246310005', 'AMEX'],
    ['341111111111111', 'AMEX'],
    ['6011111111111117', 'DISCOVER'],
    ['6500000000000002', 'DISCOVER'],
    ['9999999999999999', 'SIMULATED'],
    ['', 'SIMULATED'],
  ])('Given %s, When detecting the brand, Then it is %s', (number, brand) => {
    expect(detectSimulatedCardBrand(number)).toBe(brand);
  });

  it('Given the preset cards, Then their formatted number matches the digits and the brand is detected', () => {
    expect(SIMULATED_TEST_CARDS.map((card) => card.id)).toEqual(['approved', 'declined']);
    for (const card of SIMULATED_TEST_CARDS) {
      expect(formatCardNumberDisplay(card.number)).toBe(card.formattedNumber);
      expect(detectSimulatedCardBrand(card.number)).toBe(card.brand);
    }
  });
});
