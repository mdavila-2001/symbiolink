/**
 * `TestRequest.flush` exige un `statusText` cuando se fija un `status`, aunque la propiedad esté deprecada
 * al leerla (HTTP/2 no la transporta). Se centraliza aquí para que ningún spec ni código de producción dependa de ella.
 */
export function statusOf(status: number, headers: Record<string, string> = {}): {
  status: number;
  statusText: string;
  headers: Record<string, string>;
} {
  return { status, statusText: `HTTP ${status}`, headers };
}
