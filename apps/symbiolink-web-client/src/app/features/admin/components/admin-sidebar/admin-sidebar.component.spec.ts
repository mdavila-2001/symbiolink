import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TabItem } from '../../../../shared/components/atoms/atoms.model';
import { AdminSidebarComponent } from './admin-sidebar.component';

const TABS: readonly TabItem[] = [
  { id: 'TEMPLATES', label: 'Catálogo de Templates' },
  { id: 'ACCOUNTS', label: 'Moderación de Cuentas' },
  { id: 'TIERS', label: 'Límites de Niveles' },
];

describe('AdminSidebarComponent', () => {
  let fixture: ComponentFixture<AdminSidebarComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminSidebarComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminSidebarComponent);
    fixture.componentRef.setInput('tabs', TABS);
    fixture.componentRef.setInput('activeTab', 'TEMPLATES');
    fixture.componentRef.setInput('adminEmail', 'admin@symbiolink.local');
    fixture.detectChanges();
  });

  it('Given admin tabs, When rendered, Then marks active tab aria-selected and displays admin email', () => {
    const root = fixture.nativeElement as HTMLElement;
    const tabs = Array.from(root.querySelectorAll('[role="tab"]')) as HTMLButtonElement[];

    expect(tabs).toHaveLength(3);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
    expect(tabs[1].getAttribute('aria-selected')).toBe('false');
    expect(root.textContent).toContain('admin@symbiolink.local');
  });

  it('Given navigation interactions, When tab, back or logout clicked, Then emits expected events', () => {
    const tabSpy = vi.spyOn(fixture.componentInstance.tabSelected, 'emit');
    const backSpy = vi.spyOn(fixture.componentInstance.backToDashboardRequested, 'emit');
    const logoutSpy = vi.spyOn(fixture.componentInstance.logoutRequested, 'emit');
    const root = fixture.nativeElement as HTMLElement;

    (root.querySelectorAll('[role="tab"]')[1] as HTMLButtonElement).click();
    (root.querySelector('button[aria-label="Volver al panel personal"]') as HTMLButtonElement).click();
    (root.querySelector('button[aria-label="Cerrar sesión"]') as HTMLButtonElement).click();

    expect(tabSpy).toHaveBeenCalledWith('ACCOUNTS');
    expect(backSpy).toHaveBeenCalledTimes(1);
    expect(logoutSpy).toHaveBeenCalledTimes(1);
  });
});
