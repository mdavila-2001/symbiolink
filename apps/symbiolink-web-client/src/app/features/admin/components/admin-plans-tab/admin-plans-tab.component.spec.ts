import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AdminPlansTabComponent } from './admin-plans-tab.component';

describe('AdminPlansTabComponent', () => {
  let fixture: ComponentFixture<AdminPlansTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminPlansTabComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminPlansTabComponent);
    fixture.detectChanges();
  });

  it('Given the plans tab, When rendered, Then the Sprint 05 read-only notice is visible', () => {
    const notice = fixture.nativeElement.querySelector('.integration-notice');
    expect(notice).not.toBeNull();
    expect(notice.textContent).toContain('La configuración de límites estará disponible en Sprint 05');
  });

  it('Given the 3 plan tiers, When rendered, Then each tier card is displayed with read-only disabled limit inputs', () => {
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Plan Básico');
    expect(text).toContain('Plan Pro');
    expect(text).toContain('Plan Enterprise');

    const inputs = Array.from(
      fixture.nativeElement.querySelectorAll('.limit-readonly-input'),
    ) as HTMLInputElement[];
    expect(inputs.length).toBe(6);
    inputs.forEach((input) => {
      expect(input.disabled).toBe(true);
    });
    expect(inputs.some((input) => input.value === 'Ilimitados')).toBe(true);
  });

  it('Given tier edit buttons, When rendered, Then they are disabled', () => {
    const buttons = fixture.nativeElement.querySelectorAll('.tier-card-footer button');
    expect(buttons.length).toBe(3);
    buttons.forEach((btn: HTMLButtonElement) => {
      expect(btn.disabled).toBe(true);
    });
  });
});
