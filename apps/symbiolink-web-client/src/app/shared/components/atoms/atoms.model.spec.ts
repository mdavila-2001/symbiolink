import { describe, expect, it } from 'vitest';
import { focusElement } from './atoms.model';

describe('focusElement', () => {
  it('Given a host with a matching button, When focusElement runs, Then it receives focus', () => {
    const host = document.createElement('div');
    host.innerHTML = '<button data-tab-id="b">B</button>';
    document.body.appendChild(host);

    focusElement(host, '[data-tab-id="b"]');

    expect(document.activeElement).toBe(host.querySelector('button'));
    host.remove();
  });

  it('Given a host without a match, When focusElement runs, Then nothing throws', () => {
    const host = document.createElement('div');

    expect(() => focusElement(host, '[data-tab-id="zzz"]')).not.toThrow();
  });
});
