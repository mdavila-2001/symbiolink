import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { PageHeaderComponent } from './page-header.component';

@Component({
  selector: 'app-page-header-host',
  standalone: true,
  imports: [PageHeaderComponent],
  template: `<app-page-header title="Estudio"><span class="probe-action">Plan Básico</span></app-page-header>`,
})
class HostComponent {}

async function render(inputs: Record<string, unknown> = {}): Promise<HTMLElement> {
  await TestBed.configureTestingModule({ imports: [PageHeaderComponent] }).compileComponents();
  const fixture = TestBed.createComponent(PageHeaderComponent);
  fixture.componentRef.setInput('title', 'Estudio');
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('PageHeaderComponent', () => {
  it('Given a title, When rendered, Then exactly one h1 contains it', async () => {
    const root = await render();

    const headings = root.querySelectorAll('h1');
    expect(headings).toHaveLength(1);
    expect(headings[0].textContent?.trim()).toBe('Estudio');
  });

  it('Given a subtitle, When rendered, Then it is shown below the title', async () => {
    const root = await render({ subtitle: 'Gestiona tu árbol' });

    expect(root.querySelector('.page-header__subtitle')?.textContent?.trim()).toBe('Gestiona tu árbol');
  });

  it('Given no subtitle, When rendered, Then there is no subtitle paragraph', async () => {
    const root = await render();

    expect(root.querySelector('.page-header__subtitle')).toBeNull();
  });

  it('Given projected content, When rendered, Then it sits in the actions area', async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('.page-header__actions .probe-action')).not.toBeNull();
  });
});
