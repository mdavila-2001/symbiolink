import { describe, expect, it } from 'vitest';
import { passwordStrengthLevel, STRENGTH_LABELS } from './password-strength.model';

const MIN_LENGTH = 14;

describe('passwordStrengthLevel', () => {
  it.each([
    ['', 0],
    ['corta', 1],
    ['soloMinusculas', 2],
    ['Minusculas1YMayusculas', 3],
    ['Minusculas1-YMayusculas', 4],
  ])('Given "%s", When measured against 14 chars, Then the level is %s', (password, expected) => {
    expect(passwordStrengthLevel(password, MIN_LENGTH)).toBe(expected);
  });

  it('Given a 14-char all-lowercase password, When measured, Then it only passes the length', () => {
    expect(passwordStrengthLevel('abcdefghijklmn', MIN_LENGTH)).toBe(1);
  });

  it('Given an 8-char mixed password and minLength 8, When measured, Then it is above 1', () => {
    expect(passwordStrengthLevel('Abcdef12', 8)).toBeGreaterThan(1);
  });

  it('Given the labels, When listed, Then there is one per level from 0 to 4', () => {
    expect(STRENGTH_LABELS).toEqual(['Sin contraseña', 'Débil', 'Regular', 'Buena', 'Fuerte']);
  });
});
