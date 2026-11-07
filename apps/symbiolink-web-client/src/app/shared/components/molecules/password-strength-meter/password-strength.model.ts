export type StrengthLevel = 0 | 1 | 2 | 3 | 4;

export const STRENGTH_LABELS: readonly string[] = [
  'Sin contraseña',
  'Débil',
  'Regular',
  'Buena',
  'Fuerte',
];

const LEVELS: readonly StrengthLevel[] = [0, 1, 2, 3, 4];
const LOWERCASE = /[a-z]/;
const UPPERCASE = /[A-Z]/;
const DIGIT = /\d/;
const SYMBOL = /[^A-Za-z0-9]/;

function varietyScore(password: string): number {
  const mixedCase = LOWERCASE.test(password) && UPPERCASE.test(password);
  return [mixedCase, DIGIT.test(password), SYMBOL.test(password)].filter(Boolean).length;
}

/** 0 vacía; 1 si no alcanza `minLength`; si lo alcanza, 1 más un punto por mayúsculas+minúsculas, dígito y símbolo. */
export function passwordStrengthLevel(password: string, minLength: number): StrengthLevel {
  if (password.length === 0) {
    return LEVELS[0];
  }
  if (password.length < minLength) {
    return LEVELS[1];
  }
  return LEVELS[1 + varietyScore(password)];
}
