import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { CreateLinkCommand } from '../../../../core/models/bio-link.model';
import { LinkCreateFormComponent } from './link-create-form.component';

async function render(quota = 3) {
  await TestBed.configureTestingModule({ imports: [LinkCreateFormComponent] }).compileComponents();
  const fixture = TestBed.createComponent(LinkCreateFormComponent);
  fixture.componentRef.setInput('remainingLinksQuota', quota);
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const emitted: CreateLinkCommand[] = [];
  fixture.componentInstance.linkCreated.subscribe((command) => emitted.push(command));
  const type = (id: string, value: string): void => {
    const input = root.querySelector(`#${id}`) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const fillValid = (): void => {
    type('new-link-title', ' Mi artículo ');
    type('new-link-url', 'https://symbiolink.io/a');
    type('new-link-subtitle', ' Una línea ');
  };
  const submitButton = (): HTMLButtonElement => root.querySelector('button[type="submit"]') as HTMLButtonElement;
  const submit = (): void => {
    (root.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit', { cancelable: true }));
  };
  return { root, emitted, type, fillValid, submitButton, submit };
}

describe('LinkCreateFormComponent', () => {
  it('Given empty fields, When rendered, Then the submit button is disabled', async () => {
    const { submitButton } = await render();

    expect(submitButton().disabled).toBe(true);
  });

  it('Given valid fields, When the form is submitted, Then linkCreated emits the trimmed command', async () => {
    const { fillValid, submit, emitted } = await render();
    fillValid();

    submit();

    expect(emitted).toEqual([
      { title: 'Mi artículo', subtitle: 'Una línea', targetUrl: 'https://symbiolink.io/a' },
    ]);
  });

  it('Given a title of two characters, When the rest is valid, Then submit is disabled', async () => {
    const { fillValid, type, submitButton } = await render();
    fillValid();

    type('new-link-title', 'ab');

    expect(submitButton().disabled).toBe(true);
  });

  it('Given a url without https, When typed, Then submit is disabled', async () => {
    const { fillValid, type, submitButton } = await render();
    fillValid();

    type('new-link-url', 'http://symbiolink.io/a');

    expect(submitButton().disabled).toBe(true);
  });

  it('Given no remaining quota, When every field is valid, Then submit stays disabled and nothing is emitted', async () => {
    const { fillValid, submit, submitButton, emitted } = await render(0);
    fillValid();

    submit();

    expect(submitButton().disabled).toBe(true);
    expect(emitted).toHaveLength(0);
  });

  it('Given the title field, When rendered, Then it enforces the 80 character limit its hint announces', async () => {
    const { root } = await render();

    expect(root.querySelector('#new-link-title')?.getAttribute('maxlength')).toBe('80');
    expect(root.querySelector('#new-link-title-hint')?.textContent).toContain('80 caracteres');
  });

  it('Given a remaining quota, When rendered, Then the panel shows how many links are available', async () => {
    const { root } = await render(3);

    expect(root.querySelector('app-badge')?.textContent?.trim()).toBe('Disponibles: 3 enlaces');
  });
});
