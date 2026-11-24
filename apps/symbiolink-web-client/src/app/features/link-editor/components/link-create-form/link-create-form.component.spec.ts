import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { CreateLinkCommand } from '../../../../core/models/bio-link.model';
import { LinkCreateFormComponent } from './link-create-form.component';

function fill(root: HTMLElement, selector: string, value: string): void {
  const input = root.querySelector(selector);
  if (!(input instanceof HTMLInputElement)) {
    throw new Error(`No input found for ${selector}`);
  }
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

async function render(remaining = 3) {
  await TestBed.configureTestingModule({ imports: [LinkCreateFormComponent] }).compileComponents();
  const fixture = TestBed.createComponent(LinkCreateFormComponent);
  fixture.componentRef.setInput('remainingLinksQuota', remaining);
  const created: CreateLinkCommand[] = [];
  fixture.componentInstance.linkCreated.subscribe((command) => created.push(command));
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const form = root.querySelector('form');
  if (!(form instanceof HTMLFormElement)) {
    throw new Error('app-link-create-form did not render a form');
  }
  const fillAll = (url: string): void => {
    fill(root, '#new-link-title', '  Paper de idempotencia ');
    fill(root, '#new-link-subtitle', ' Notas de arquitectura ');
    fill(root, '#new-link-url', url);
    fixture.detectChanges();
  };
  const submit = (): void => {
    form.dispatchEvent(new Event('submit', { cancelable: true }));
  };
  return { fixture, root, fillAll, submit, created };
}

describe('LinkCreateFormComponent', () => {
  it('Given valid values, When submitted, Then linkCreated emits the trimmed title, subtitle and url', async () => {
    const { fillAll, submit, created } = await render();
    fillAll('https://symbiolink.io/articles/amqp');
    submit();

    expect(created).toEqual([
      {
        title: 'Paper de idempotencia',
        subtitle: 'Notas de arquitectura',
        targetUrl: 'https://symbiolink.io/articles/amqp',
      },
    ]);
  });

  it('Given an http url, When rendered, Then the submit button is disabled and nothing emits', async () => {
    const { root, fillAll, submit, created } = await render();
    fillAll('http://inseguro.example');
    submit();

    expect(root.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(true);
    expect(created).toHaveLength(0);
  });

  it('Given remainingLinksQuota 2, When rendered, Then the badge reads "Disponibles: 2 enlaces"', async () => {
    const { root } = await render(2);

    expect(root.querySelector('app-badge')?.textContent?.trim()).toBe('Disponibles: 2 enlaces');
  });

  it('Given the form, When rendered, Then every field starts empty', async () => {
    const { root } = await render();
    const values = ['#new-link-title', '#new-link-url', '#new-link-subtitle'].map(
      (selector) => root.querySelector<HTMLInputElement>(selector)?.value,
    );

    expect(values).toEqual(['', '', '']);
  });

  it('Given source catalog picker toggled, When Portafolio selected, Then title, baseUrl, sourceCode and iconKey prefill', async () => {
    const { fixture, root, submit, created } = await render();
    const toggleBtn = Array.from(root.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Elegir ícono'),
    );
    toggleBtn?.click();
    fixture.detectChanges();

    const search = root.querySelector('#create-link-source-search') as HTMLInputElement;
    expect(search).toBeTruthy();
    search.value = 'Portafolio';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const card = root.querySelector('button.picker__card') as HTMLButtonElement;
    card.click();
    fixture.detectChanges();

    fill(root, '#new-link-url', 'https://mi-portafolio.dev');
    fixture.detectChanges();
    submit();

    expect(created).toEqual([
      {
        title: 'Portafolio',
        subtitle: '',
        targetUrl: 'https://mi-portafolio.dev',
        sourceCode: 'portfolio',
        iconKey: 'briefcase',
      },
    ]);
  });
});
