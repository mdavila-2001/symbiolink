import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import type {
  BlockedCardDto,
  BlockedCardStatus,
  PaymentErrorLogDto,
} from '../../../../core/models/payment-api.model';
import type { SelectOption, TabItem } from '../../../../shared/components/atoms/atoms.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { SelectComponent } from '../../../../shared/components/atoms/select/select.component';
import { TabListComponent } from '../../../../shared/components/atoms/tab-list/tab-list.component';
import { TextInputComponent } from '../../../../shared/components/atoms/text-input/text-input.component';
import { EmptyStateCardComponent } from '../../../../shared/components/view-states/empty-state-card/empty-state-card.component';
import { SkeletonLoaderComponent } from '../../../../shared/components/view-states/skeleton-loader/skeleton-loader.component';
import { cardStatusLabel } from '../../../../core/models/status-labels';

export type PaymentsSubTab = 'BLOCKED' | 'LOGS';
export type BlockedStatusChoice = BlockedCardStatus | 'ALL';

export interface BlockedCardsFilterEvent {
  readonly status: BlockedStatusChoice;
  readonly last4: string;
}

export interface ErrorLogsFilterEvent {
  readonly last4: string;
  readonly errorCode: string;
}

export interface UnblockCardSubmitEvent {
  readonly cardId: string;
  readonly reason: string;
}

const SUB_TABS: readonly TabItem[] = [
  { id: 'BLOCKED', label: 'Tarjetas bloqueadas' },
  { id: 'LOGS', label: 'Historial de errores' },
];

const STATUS_OPTIONS: readonly SelectOption[] = [
  { value: 'ALL', label: 'Todos los estados' },
  { value: 'BLOCKED', label: 'Bloqueadas (BLOCKED)' },
  { value: 'UNBLOCKED', label: 'Desbloqueadas (UNBLOCKED)' },
];

@Component({
  selector: 'app-admin-payments-tab',
  standalone: true,
  imports: [
    BadgeComponent,
    ButtonComponent,
    SelectComponent,
    TabListComponent,
    TextInputComponent,
    EmptyStateCardComponent,
    SkeletonLoaderComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-payments-tab.component.html',
  styleUrl: './admin-payments-tab.component.css',
})
export class AdminPaymentsTabComponent {
  protected readonly cardStatusLabel = cardStatusLabel;

  readonly blockedCards = input<readonly BlockedCardDto[]>([]);
  readonly blockedCardsLoading = input<boolean>(false);
  readonly blockedCardsPage = input<number>(0);
  readonly blockedCardsTotalPages = input<number>(0);
  readonly blockedCardsTotalElements = input<number>(0);

  readonly errorLogs = input<readonly PaymentErrorLogDto[]>([]);
  readonly errorLogsLoading = input<boolean>(false);
  readonly errorLogsPage = input<number>(0);
  readonly errorLogsTotalPages = input<number>(0);
  readonly errorLogsTotalElements = input<number>(0);

  readonly actionInProgressId = input<string | null>(null);

  readonly blockedFilterChanged = output<BlockedCardsFilterEvent>();
  readonly blockedPageChanged = output<number>();
  readonly unblockRequested = output<UnblockCardSubmitEvent>();
  readonly errorLogsFilterChanged = output<ErrorLogsFilterEvent>();
  readonly errorLogsPageChanged = output<number>();
  readonly refreshRequested = output<void>();

  protected readonly subTabs = SUB_TABS;
  protected readonly statusOptions = STATUS_OPTIONS;
  protected readonly activeSubTab = signal<PaymentsSubTab>('BLOCKED');

  protected readonly statusFilter = signal<string>('ALL');
  protected readonly last4Filter = signal<string>('');
  protected readonly logLast4Filter = signal<string>('');
  protected readonly logErrorCodeFilter = signal<string>('');

  protected readonly pendingUnblockCard = signal<BlockedCardDto | null>(null);
  protected readonly unblockReason = signal<string>('');
  protected readonly unblockReasonError = signal<string>('');

  protected onSubTabSelected(id: string): void {
    this.activeSubTab.set(id === 'LOGS' ? 'LOGS' : 'BLOCKED');
    this.cancelUnblock();
  }

  protected applyBlockedFilters(): void {
    const rawStatus = this.statusFilter();
    const status: BlockedStatusChoice =
      rawStatus === 'BLOCKED' || rawStatus === 'UNBLOCKED' ? rawStatus : 'ALL';
    this.blockedFilterChanged.emit({ status, last4: this.last4Filter().trim() });
  }

  protected applyLogFilters(): void {
    this.errorLogsFilterChanged.emit({
      last4: this.logLast4Filter().trim(),
      errorCode: this.logErrorCodeFilter().trim(),
    });
  }

  protected openUnblockDialog(card: BlockedCardDto): void {
    this.pendingUnblockCard.set(card);
    this.unblockReason.set('');
    this.unblockReasonError.set('');
  }

  protected cancelUnblock(): void {
    this.pendingUnblockCard.set(null);
    this.unblockReason.set('');
    this.unblockReasonError.set('');
  }

  protected confirmUnblock(): void {
    const card = this.pendingUnblockCard();
    const reason = this.unblockReason().trim();
    if (card === null) {
      return;
    }
    if (reason.length < 4) {
      this.unblockReasonError.set('Ingresa un motivo auditable (mínimo 4 caracteres).');
      return;
    }
    this.unblockRequested.emit({ cardId: card.id, reason });
    this.cancelUnblock();
  }

  protected shortId(id: string | null): string {
    return id ? `${id.slice(0, 8)}…` : '—';
  }
}
