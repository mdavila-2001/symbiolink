import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ERROR_FILE_TOO_LARGE,
  ERROR_FILE_TYPE_NOT_ALLOWED,
  FileInputComponent,
  formatBytes,
  matchesAccept,
} from './file-input.component';

const KIB = 1024;

function fileOf(name: string, type: string, bytes = KIB): File {
  return new File([new Uint8Array(bytes)], name, { type });
}

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({ imports: [FileInputComponent] }).compileComponents();
  const fixture = TestBed.createComponent(FileInputComponent);
  fixture.componentRef.setInput('fieldId', 'avatar');
  fixture.componentRef.setInput('label', 'Avatar');
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  const events = { selected: [] as File[], cleared: 0 };
  fixture.componentInstance.fileSelected.subscribe((file) => events.selected.push(file));
  fixture.componentInstance.fileCleared.subscribe(() => (events.cleared += 1));
  return {
    fixture,
    component: fixture.componentInstance,
    root: fixture.nativeElement as HTMLElement,
    events,
  };
}

afterEach(() => vi.restoreAllMocks());

describe('FileInputComponent', () => {
  it('Given an image file, When accepted, Then it is emitted and a blob preview is rendered', async () => {
    const { fixture, component, root, events } = await render();
    const file = fileOf('foto.png', 'image/png');

    component.acceptFile(file);
    fixture.detectChanges();

    expect(events.selected).toEqual([file]);
    expect(root.querySelector('img')?.getAttribute('src')?.startsWith('blob:')).toBe(true);
  });

  it('Given a non-image file, When accepted, Then it shows name and size without a preview', async () => {
    const { fixture, component, root, events } = await render();

    component.acceptFile(fileOf('notas.txt', 'text/plain', 2 * KIB));
    fixture.detectChanges();

    expect(events.selected).toHaveLength(1);
    expect(root.querySelector('img')).toBeNull();
    expect(root.textContent).toContain('notas.txt');
    expect(root.textContent).toContain('2.0 KB');
  });

  it('Given a file over the limit, When accepted, Then nothing is emitted and the size error shows', async () => {
    const { fixture, component, root, events } = await render({ maxSizeBytes: KIB });

    component.acceptFile(fileOf('grande.png', 'image/png', 2 * KIB));
    fixture.detectChanges();

    expect(events.selected).toHaveLength(0);
    expect(root.querySelector('[role="alert"]')?.textContent).toContain(ERROR_FILE_TOO_LARGE);
  });

  it('Given accept "image/*", When a pdf is accepted, Then nothing is emitted and the type error shows', async () => {
    const { fixture, component, root, events } = await render({ accept: 'image/*' });

    component.acceptFile(fileOf('cv.pdf', 'application/pdf'));
    fixture.detectChanges();

    expect(events.selected).toHaveLength(0);
    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      ERROR_FILE_TYPE_NOT_ALLOWED,
    );
  });

  it('Given a selected image, When another is accepted, Then the previous url is revoked', async () => {
    const revoke = vi.spyOn(URL, 'revokeObjectURL');
    const { component } = await render();

    component.acceptFile(fileOf('a.png', 'image/png'));
    component.acceptFile(fileOf('b.png', 'image/png'));

    expect(revoke).toHaveBeenCalledTimes(1);
  });

  it('Given a selected image, When cleared, Then fileCleared emits, the preview goes and the url is revoked', async () => {
    const revoke = vi.spyOn(URL, 'revokeObjectURL');
    const { fixture, component, root, events } = await render();
    component.acceptFile(fileOf('a.png', 'image/png'));
    fixture.detectChanges();

    root.querySelector<HTMLButtonElement>('.dropzone__clear button')?.click();
    fixture.detectChanges();

    expect(events.cleared).toBe(1);
    expect(root.querySelector('img')).toBeNull();
    expect(revoke).toHaveBeenCalledTimes(1);
  });

  it('Given a selected image, When the component is destroyed, Then the url is revoked', async () => {
    const revoke = vi.spyOn(URL, 'revokeObjectURL');
    const { fixture, component } = await render();
    component.acceptFile(fileOf('a.png', 'image/png'));

    fixture.destroy();

    expect(revoke).toHaveBeenCalledTimes(1);
  });

  it('Given an error input and a valid file, When rendered, Then the consumer error wins and the input is invalid', async () => {
    const { root } = await render({ error: 'Sube una imagen' });

    const input = root.querySelector('input[type="file"]');
    expect(input?.getAttribute('aria-invalid')).toBe('true');
    expect(input?.getAttribute('aria-describedby')).toBe('avatar-error');
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('Sube una imagen');
  });

  it('Given the native input changes, When a file is chosen, Then it is accepted', async () => {
    const { root, events } = await render();
    const input = root.querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(input, 'files', {
      value: [fileOf('foto.png', 'image/png')],
      configurable: true,
    });

    input.dispatchEvent(new Event('change'));

    expect(events.selected).toHaveLength(1);
  });
});

describe('matchesAccept', () => {
  it.each([
    [fileOf('a.png', 'image/png'), 'image/*', true],
    [fileOf('cv.pdf', 'application/pdf'), '.pdf', true],
    [fileOf('cv.PDF', 'application/pdf'), '.pdf', true],
    [fileOf('a.txt', 'text/plain'), 'image/*', false],
    [fileOf('a.png', 'image/png'), 'image/png,image/jpeg', true],
    [fileOf('a.gif', 'image/gif'), '', true],
  ])('Given %o and accept "%s", When matched, Then it is %s', (file, accept, expected) => {
    expect(matchesAccept(file, accept)).toBe(expected);
  });
});

describe('formatBytes', () => {
  it.each([
    [512, '512 B'],
    [2048, '2.0 KB'],
    [5 * KIB * KIB, '5.0 MB'],
  ])('Given %i bytes, When formatted, Then it reads %s', (bytes, expected) => {
    expect(formatBytes(bytes)).toBe(expected);
  });
});
