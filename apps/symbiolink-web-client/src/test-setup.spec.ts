import { describe, expect, it } from 'vitest';

describe('Vitest setup file (src/test-setup.config.ts)', () => {
  it('Given a dialog, When showModal and close run, Then open toggles and close fires', () => {
    const dialog = document.createElement('dialog');
    let closed = 0;
    dialog.addEventListener('close', () => (closed += 1));

    dialog.showModal();
    expect(dialog.hasAttribute('open')).toBe(true);
    dialog.close();

    expect(dialog.hasAttribute('open')).toBe(false);
    expect(closed).toBe(1);
  });

  it('Given a blob, When createObjectURL runs, Then it returns a blob url', () => {
    const url = URL.createObjectURL(new Blob(['x']));

    expect(url.startsWith('blob:')).toBe(true);
    expect(() => URL.revokeObjectURL(url)).not.toThrow();
  });
});
