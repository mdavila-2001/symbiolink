/** Longitud mínima de la contraseña maestra: la exige el hash Argon2id de ms-identity. */
export const MIN_PASSWORD_LENGTH = 14;

export const MIN_DISPLAY_NAME_LENGTH = 2;

/** Identificador público: 3 a 30 caracteres en minúsculas, números, puntos, guiones o guiones bajos. */
export const USERNAME_PATTERN = /^[a-z0-9._-]{3,30}$/;
