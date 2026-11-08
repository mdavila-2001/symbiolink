/**
 * Setup global de los tests: jsdom no implementa <dialog>.showModal()/close()
 * ni URL.createObjectURL, que usan los átomos date-picker-dialog y file-input.
 */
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
