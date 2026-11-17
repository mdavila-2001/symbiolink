import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import type { AdminAccountItemDto } from '../../../../core/models/account-admin-api.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { EmptyStateCardComponent } from '../../../../shared/components/view-states/empty-state-card/empty-state-card.component';
import { SkeletonLoaderComponent } from '../../../../shared/components/view-states/skeleton-loader/skeleton-loader.component';

export type AccountModerationAction = 'SUSPEND' | 'REACTIVATE';

interface AccountConfirmation {
  readonly account: AdminAccountItemDto;
  readonly action: AccountModerationAction;
}

@Component({
  selector: 'app-admin-accounts-tab',
  standalone: true,
  imports: [BadgeComponent, ButtonComponent, EmptyStateCardComponent, SkeletonLoaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-accounts-tab.component.html',
  styleUrl: './admin-accounts-tab.component.css',
})
export class AdminAccountsTabComponent {
  readonly accounts = input<readonly AdminAccountItemDto[]>([]);
  readonly loading = input<boolean>(false);
  readonly actionInProgressId = input<string | null>(null);
  readonly page = input<number>(0);
  readonly totalElements = input<number>(0);
  readonly totalPages = input<number>(0);

  readonly suspendRequested = output<string>();
  readonly reactivateRequested = output<string>();
  readonly pageChanged = output<number>();
  readonly refreshRequested = output<void>();

  protected readonly pendingConfirmation = signal<AccountConfirmation | null>(null);

  protected requestConfirmation(account: AdminAccountItemDto, action: AccountModerationAction): void {
    if (this.isAnyActionBusy()) {
      return;
    }
    this.pendingConfirmation.set({ account, action });
  }

  protected cancelConfirmation(): void {
    this.pendingConfirmation.set(null);
  }

  protected confirmPendingAction(): void {
    const pending = this.pendingConfirmation();
    if (!pending) {
      return;
    }
    this.pendingConfirmation.set(null);
    if (pending.action === 'SUSPEND') {
      this.suspendRequested.emit(pending.account.accountId);
      return;
    }
    this.reactivateRequested.emit(pending.account.accountId);
  }

  protected goToPreviousPage(): void {
    if (this.page() > 0 && !this.loading()) {
      this.pageChanged.emit(this.page() - 1);
    }
  }

  protected goToNextPage(): void {
    if (this.page() + 1 < this.totalPages() && !this.loading()) {
      this.pageChanged.emit(this.page() + 1);
    }
  }

  protected buttonStateFor(accountId: string): 'idle' | 'loading' | 'disabled' {
    const activeId = this.actionInProgressId();
    if (activeId === accountId) {
      return 'loading';
    }
    return activeId !== null ? 'disabled' : 'idle';
  }

  protected statusTone(status: string): 'success' | 'danger' | 'warning' | 'neutral' {
    if (status === 'ACTIVE') {
      return 'success';
    }
    if (status === 'SUSPENDED') {
      return 'danger';
    }
    return 'warning';
  }

  protected isAnyActionBusy(): boolean {
    return this.actionInProgressId() !== null;
  }
}
