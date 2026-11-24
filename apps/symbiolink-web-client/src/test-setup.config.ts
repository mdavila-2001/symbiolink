/**
 * Setup global de los tests: happy-dom/jsdom y aislamiento entre specs cuando
 * Vitest corre sin aislamiento por archivo (limpieza de storage) y stubs de <dialog>/Blob.
 */
import { beforeEach } from 'vitest';

interface HappyDomWindow {
  readonly happyDOM?: {
    settings: {
      enableImageFileLoading: boolean;
      fetch: { interceptor: unknown };
    };
  };
}

function isolateHappyDomNetwork(): void {
  if (typeof window === 'undefined') return;
  const happyDOM = (window as unknown as HappyDomWindow).happyDOM;
  if (!happyDOM) return;
  happyDOM.settings.enableImageFileLoading = false;
  happyDOM.settings.fetch.interceptor = {
    beforeAsyncRequest: async ({ window: win }: { window: { Response: typeof Response } }) =>
      new win.Response('[]', { status: 200, headers: { 'content-type': 'application/json' } }),
  };
}

function clearBrowserStorage(): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage?.clear();
  window.localStorage?.clear();
}

function resetNavigatorBeacon(): void {
  if (typeof navigator === 'undefined' || !('sendBeacon' in navigator)) return;
  Object.defineProperty(navigator, 'sendBeacon', {
    value: undefined,
    configurable: true,
    writable: true,
  });
}

function normalizeTextareaRows(): void {
  if (typeof HTMLTextAreaElement === 'undefined' || typeof document === 'undefined') return;
  const probe = document.createElement('textarea');
  probe.setAttribute('rows', '6');
  if (typeof (probe as unknown as { rows: unknown }).rows === 'number') return;
  Object.defineProperty(HTMLTextAreaElement.prototype, 'rows', {
    configurable: true,
    get(this: HTMLTextAreaElement): number {
      const parsed = Number.parseInt(this.getAttribute('rows') ?? '', 10);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 2;
    },
    set(this: HTMLTextAreaElement, value: number): void {
      this.setAttribute('rows', String(value));
    },
  });
}

beforeEach(() => {
  isolateHappyDomNetwork();
  clearBrowserStorage();
  resetNavigatorBeacon();
});

isolateHappyDomNetwork();
normalizeTextareaRows();

if (
  typeof HTMLDialogElement !== 'undefined' &&
  typeof HTMLDialogElement.prototype.showModal !== 'function'
) {
  const openDialog = function (this: HTMLDialogElement): void {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.show = openDialog;
  HTMLDialogElement.prototype.showModal = openDialog;
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement): void {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
}

if (typeof URL.createObjectURL !== 'function') {
  URL.createObjectURL = (): string => 'blob:vitest-preview';
  URL.revokeObjectURL = (): void => {
    // jsdom no implementa Blob URLs; los specs de file-input espían esta función.
  };
}
