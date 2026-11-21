import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AnalyticsTopLinksComponent } from './analytics-top-links.component';

describe('AnalyticsTopLinksComponent', () => {
  let fixture: ComponentFixture<AnalyticsTopLinksComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AnalyticsTopLinksComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(AnalyticsTopLinksComponent);
  });

  it('Given ranked top links and resolved titles, When rendered, Then displays rank, title, clicks and percentage', () => {
    fixture.componentRef.setInput('topLinks', [
      { linkId: 'lnk-abc12345', targetType: 'LINK', clicks: 15 },
      { linkId: 'lnk-unmapped9', targetType: 'SOCIAL', clicks: 5 },
    ]);
    fixture.componentRef.setInput('linkTitles', { 'lnk-abc12345': 'Mi Portafolio' });
    fixture.componentRef.setInput('totalClicks', 20);
    fixture.detectChanges();

    const rows = fixture.nativeElement.querySelectorAll('.top-links__row');
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain('#1');
    expect(rows[0].textContent).toContain('Mi Portafolio');
    expect(rows[0].textContent).toContain('Más interactuado · Top #1');
    expect(rows[0].textContent).toContain('15 clics');
    expect(rows[0].textContent).toContain('75 %');
    expect(rows[1].textContent).toContain('Red social');
    expect(rows[1].textContent).toContain('Enlace lnk-unma');
  });
});
