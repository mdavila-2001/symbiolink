import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import type { AdminAccountItemDto } from '../../../../core/models/account-admin-api.model';
import { AdminAccountsTabComponent } from './admin-accounts-tab.component';

const MOCK_ACCOUNTS: readonly AdminAccountItemDto[] = [
  {
    accountId: '7f1c0c2e-0000-4000-8000-000000000001',
    maskedEmail: 'va***@symbiolink.io',
    role: 'ROLE_USER',
    status: 'ACTIVE',
    createdAt: '2026-11-10T10:00:00Z',
  },
  {
    accountId: '7f1c0c2e-0000-4000-8000-000000000002',
    maskedEmail: 'sp***@malicious.net',
    role: 'ROLE_USER',
    status: 'SUSPENDED',
    createdAt: '2026-11-11T10:00:00Z',
  },
];

describe('AdminAccountsTabComponent', () => {
  let fixture: ComponentFixture<AdminAccountsTabComponent>;
  let component: AdminAccountsTabComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminAccountsTabComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminAccountsTabComponent);
    component = fixture.componentInstance;
  });

  it('Given loading is true with empty accounts, When rendered, Then skeleton loader is displayed', () => {
    fixture.componentRef.setInput('accounts', []);
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-skeleton-loader')).not.toBeNull();
  });

  it('Given no accounts and not loading, When rendered, Then empty state card is displayed', () => {
    fixture.componentRef.setInput('accounts', []);
    fixture.componentRef.setInput('loading', false);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-empty-state-card')).not.toBeNull();
  });

  it('Given real accounts, When rendered, Then masked emails, roles and status badges are displayed', () => {
    fixture.componentRef.setInput('accounts', MOCK_ACCOUNTS);
    fixture.componentRef.setInput('totalElements', 2);
    fixture.componentRef.setInput('totalPages', 1);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('va***@symbiolink.io');
    expect(text).toContain('sp***@malicious.net');
    expect(text).toContain('ACTIVE');
    expect(text).toContain('SUSPENDED');
  });

  it('Given an active account, When clicking Suspender and confirming, Then suspendRequested emits accountId', () => {
    fixture.componentRef.setInput('accounts', MOCK_ACCOUNTS);
    fixture.detectChanges();

    let emittedId: string | undefined;
    component.suspendRequested.subscribe((id) => {
      emittedId = id;
    });

    const suspendBtn = fixture.nativeElement.querySelector(
      'button[aria-label="Suspender cuenta va***@symbiolink.io"]',
    ) as HTMLButtonElement | null;
    expect(suspendBtn).not.toBeNull();
    suspendBtn?.click();
    fixture.detectChanges();

    expect(emittedId).toBeUndefined();
    const confirmDialog = fixture.nativeElement.querySelector('[role="alertdialog"]');
    expect(confirmDialog).not.toBeNull();

    const buttons = Array.from(confirmDialog.querySelectorAll('button')) as HTMLButtonElement[];
    const confirmBtn = buttons.find((b) => b.textContent?.includes('Confirmar suspensión'));
    confirmBtn?.click();
    fixture.detectChanges();

    expect(emittedId).toBe('7f1c0c2e-0000-4000-8000-000000000001');
  });

  it('Given a suspended account, When clicking Reactivar and confirming, Then reactivateRequested emits accountId', () => {
    fixture.componentRef.setInput('accounts', MOCK_ACCOUNTS);
    fixture.detectChanges();

    let emittedId: string | undefined;
    component.reactivateRequested.subscribe((id) => {
      emittedId = id;
    });

    const reactivateBtn = fixture.nativeElement.querySelector(
      'button[aria-label="Reactivar cuenta sp***@malicious.net"]',
    ) as HTMLButtonElement | null;
    reactivateBtn?.click();
    fixture.detectChanges();

    const confirmDialog = fixture.nativeElement.querySelector('[role="alertdialog"]');
    const buttons = Array.from(confirmDialog.querySelectorAll('button')) as HTMLButtonElement[];
    const confirmBtn = buttons.find((b) => b.textContent?.includes('Confirmar reactivación'));
    confirmBtn?.click();
    fixture.detectChanges();

    expect(emittedId).toBe('7f1c0c2e-0000-4000-8000-000000000002');
  });

  it('Given pagination controls, When clicking Siguiente on page 0 of 2, Then pageChanged emits 1', () => {
    fixture.componentRef.setInput('accounts', MOCK_ACCOUNTS);
    fixture.componentRef.setInput('page', 0);
    fixture.componentRef.setInput('totalPages', 2);
    fixture.componentRef.setInput('totalElements', 25);
    fixture.detectChanges();

    let nextPage: number | undefined;
    component.pageChanged.subscribe((p) => {
      nextPage = p;
    });

    const nextBtn = fixture.nativeElement.querySelector('button[aria-label="Página siguiente"]') as HTMLButtonElement;
    nextBtn.click();

    expect(nextPage).toBe(1);
  });
});
