/** El gateway no expone `Retry-After` por CORS hasta que se fusione su cambio: sin cabecera se asume lo que envían los servicios. */
export const DEFAULT_RETRY_AFTER_SECONDS = 5;

/** Segundos de una cabecera `Retry-After` en formato numérico; `undefined` si falta o no es un entero positivo. */
export function parseRetryAfter(header: string | null): number | undefined {
  if (header === null) {
    return undefined;
  }
  const seconds = Number(header);
  return Number.isInteger(seconds) && seconds > 0 ? seconds : undefined;
}
