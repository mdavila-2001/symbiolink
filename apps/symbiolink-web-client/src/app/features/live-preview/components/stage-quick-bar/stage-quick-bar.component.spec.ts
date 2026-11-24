import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { StageQuickBarComponent } from './stage-quick-bar.component';

describe('StageQuickBarComponent', () => {
  it('Given a LINK category, When buttons are clicked, Then all five quick action outputs emit', async () => {
    await TestBed.configureTestingModule({
      imports: [StageQuickBarComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(StageQuickBarComponent);
    fixture.componentRef.setInput('category', 'LINK');
    const calls: string[] = [];
    fixture.componentInstance.moveUp.subscribe(() => calls.push('up'));
    fixture.componentInstance.moveDown.subscribe(() => calls.push('down'));
    fixture.componentInstance.duplicate.subscribe(() => calls.push('dup'));
    fixture.componentInstance.toggleHide.subscribe(() => calls.push('hide'));
    fixture.componentInstance.remove.subscribe(() => calls.push('del'));
    fixture.detectChanges();

    const buttons = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button.quick-btn'),
    ) as HTMLButtonElement[];
    expect(buttons).toHaveLength(5);
    buttons.forEach((btn) => btn.click());
    expect(calls).toEqual(['up', 'down', 'dup', 'hide', 'del']);
  });

  it('Given a BLOCK category, When rendered, Then Duplicar is omitted', async () => {
    await TestBed.configureTestingModule({
      imports: [StageQuickBarComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(StageQuickBarComponent);
    fixture.componentRef.setInput('category', 'BLOCK');
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Duplicar');
  });
});
