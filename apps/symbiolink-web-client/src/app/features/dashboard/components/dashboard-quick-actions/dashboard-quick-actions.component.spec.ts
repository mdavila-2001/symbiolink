import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { StudioSectionTab } from '../../../../core/models/studio.model';
import { DashboardQuickActionsComponent } from './dashboard-quick-actions.component';

describe('DashboardQuickActionsComponent', () => {
  it('Given module counts, When rendered and a card is clicked, Then all 4 quick actions render and emit the selected StudioSectionTab', () => {
    const fixture = TestBed.createComponent(DashboardQuickActionsComponent);
    fixture.componentRef.setInput('linksCount', 4);
    fixture.componentRef.setInput('blocksCount', 3);
    fixture.componentRef.setInput('themesCount', 4);
    fixture.componentRef.setInput('socialLinksCount', 2);
    fixture.detectChanges();

    const selected: StudioSectionTab[] = [];
    fixture.componentInstance.tabSelected.subscribe((tab) => selected.push(tab));

    const buttons = (fixture.nativeElement as HTMLElement).querySelectorAll('button.quick-card');
    expect(buttons).toHaveLength(4);
    expect(fixture.nativeElement.textContent).toContain('4 enlaces');
    expect(fixture.nativeElement.textContent).toContain('3 bloques');
    expect(fixture.nativeElement.textContent).toContain('4 temas');
    expect(fixture.nativeElement.textContent).toContain('2 redes');

    (buttons[2] as HTMLButtonElement).click();
    expect(selected).toEqual(['THEMES']);
  });
});
