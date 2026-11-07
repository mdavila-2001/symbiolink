import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { FormActionsAlign, FormActionsComponent } from './form-actions.component';

@Component({
  selector: 'app-form-actions-host',
  standalone: true,
  imports: [FormActionsComponent],
  template: `
    <app-form-actions [align]="align()">
      <button type="submit" data-test="primary">Guardar</button>
      <button type="button" data-test="secondary">Cancelar</button>
    </app-form-actions>
  `,
})
class HostComponent {
  readonly align = signal<FormActionsAlign>('end');
}

@Component({
  selector: 'app-form-actions-default-host',
  standalone: true,
  imports: [FormActionsComponent],
  template: `<app-form-actions
    ><button type="button" data-test="primary">Guardar</button></app-form-actions
  >`,
})
class DefaultHostComponent {}

async function renderHost(align: FormActionsAlign) {
  await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
  const fixture = TestBed.createComponent(HostComponent);
  fixture.componentInstance.align.set(align);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('FormActionsComponent', () => {
  it('Given two buttons projected, When rendered, Then both appear inside the row', async () => {
    const root = await renderHost('end');

    expect(root.querySelectorAll('.form-actions [data-test]')).toHaveLength(2);
  });

  it('Given no align, When rendered, Then data-align is "end"', async () => {
    await TestBed.configureTestingModule({ imports: [DefaultHostComponent] }).compileComponents();
    const fixture = TestBed.createComponent(DefaultHostComponent);
    fixture.detectChanges();
    const host = (fixture.nativeElement as HTMLElement).querySelector('app-form-actions');

    expect(host?.getAttribute('data-align')).toBe('end');
  });

  it('Given align between, When rendered, Then data-align is "between"', async () => {
    const root = await renderHost('between');

    expect(root.querySelector('app-form-actions')?.getAttribute('data-align')).toBe('between');
  });
});
