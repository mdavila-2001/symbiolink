import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import type {
  AdminAccountItemDto,
  AdminAccountStatusFilter,
} from '../../../../core/models/account-admin-api.model';
import type { AccountPlanSummaryDto } from '../../../../core/models/plan.model';
import type { PlanCode } from '../../../../core/models/view-state.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { EmptyStateCardComponent } from '../../../../shared/components/view-states/empty-state-card/empty-state-card.component';
import { SkeletonLoaderComponent } from '../../../../shared/components/view-states/skeleton-loader/skeleton-loader.component';
import { accountRoleLabel, accountStatusLabel, subscriptionStatusLabel } from '../../../../core/models/status-labels';

export type AccountModerationAction = 'SUSPEND' | 'REACTIVATE';
export type AccountStatusChoice = AdminAccountStatusFilter | 'ALL';

export interface AccountFilterCriteria {
  readonly q: string;
  readonly status: AccountStatusChoice;
}

export interface AccountPlanAssignmentEvent {
  readonly accountId: string;
  readonly tier: PlanCode;
}

interface AccountConfirmation {
  readonly account: AdminAccountItemDto;
  readonly action: AccountModerationAction;
}

const PLAN_OPTIONS: readonly PlanCode[] = ['BASICO', 'PRO', 'ULTRA'];

@Component({
  selector: 'app-admin-accounts-tab',
  standalone: true,
  imports: [BadgeComponent, ButtonComponent, EmptyStateCardComponent, SkeletonLoaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-accounts-tab.component.html',
  styleUrl: './admin-accounts-tab.component.css',
})
export class AdminAccountsTabComponent {
  protected readonly accountRoleLabel = accountRoleLabel;
  protected readonly accountStatusLabel = accountStatusLabel;
  protected readonly subscriptionStatusLabel = subscriptionStatusLabel;

  readonly accounts = input<readonly AdminAccountItemDto[]>([]);
  readonly loading = input<boolean>(false);
  readonly accountPlans = input<Readonly<Record<string, AccountPlanSummaryDto>>>({});
  readonly actionInProgressId = input<string | null>(null);
  readonly page = input<number>(0);
  readonly totalElements = input<number>(0);
  readonly totalPages = input<number>(0);

  readonly suspendRequested = output<string>();
  readonly reactivateRequested = output<string>();
  readonly assignPlanRequested = output<AccountPlanAssignmentEvent>();
  readonly filterChanged = output<AccountFilterCriteria>();
  readonly pageChanged = output<number>();
  readonly refreshRequested = output<void>();

  protected readonly planOptions = PLAN_OPTIONS;
  protected readonly searchQuery = signal<string>('');
  protected readonly statusFilter = signal<AccountStatusChoice>('ALL');
  protected readonly selectedPlans = signal<Readonly<Record<string, PlanCode>>>({});
  protected readonly pendingConfirmation = signal<AccountConfirmation | null>(null);

  protected onSearchInput(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.searchQuery.set(target.value);
    }
  }

  protected onStatusFilterChange(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLSelectElement) {
      const value = target.value as AccountStatusChoice;
      this.statusFilter.set(value);
      this.applyFilters();
    }
  }

  protected submitSearch(event: Event): void {
    event.preventDefault();
    this.applyFilters();
  }

  protected clearFilters(): void {
    this.searchQuery.set('');
    this.statusFilter.set('ALL');
    this.applyFilters();
  }

  protected applyFilters(): void {
    this.filterChanged.emit({
      q: this.searchQuery().trim(),
      status: this.statusFilter(),
    });
  }

  protected currentPlanFor(accountId: string): AccountPlanSummaryDto | undefined {
    return this.accountPlans()[accountId];
  }

  protected selectedPlanFor(accountId: string): PlanCode {
    return this.selectedPlans()[accountId] ?? this.currentPlanFor(accountId)?.tier ?? 'PRO';
  }

  protected isCurrentPlanSelected(accountId: string): boolean {
    return this.currentPlanFor(accountId)?.tier === this.selectedPlanFor(accountId);
  }

  protected planTone(status: string): 'success' | 'warning' | 'neutral' {
    if (status === 'ACTIVE') {
      return 'success';
    }
    return status === 'PAST_DUE' ? 'warning' : 'neutral';
  }

  protected onPlanSelectionChange(accountId: string, event: Event): void {
    const target = event.target;
    if (target instanceof HTMLSelectElement) {
      this.selectedPlans.update((map) => ({
        ...map,
        [accountId]: target.value as PlanCode,
      }));
    }
  }

  protected requestPlanAssignment(accountId: string): void {
    if (this.isAnyActionBusy() || this.isCurrentPlanSelected(accountId)) {
      return;
    }
    this.assignPlanRequested.emit({
      accountId,
      tier: this.selectedPlanFor(accountId),
    });
  }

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

  protected planButtonStateFor(accountId: string): 'idle' | 'loading' | 'disabled' {
    const state = this.buttonStateFor(accountId);
    return state === 'idle' && this.isCurrentPlanSelected(accountId) ? 'disabled' : state;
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
