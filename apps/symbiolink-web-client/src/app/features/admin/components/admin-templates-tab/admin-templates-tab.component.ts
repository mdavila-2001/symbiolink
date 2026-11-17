import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import type { TemplateViewDto } from '../../../../core/models/template-api.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { EmptyStateCardComponent } from '../../../../shared/components/view-states/empty-state-card/empty-state-card.component';
import { SkeletonLoaderComponent } from '../../../../shared/components/view-states/skeleton-loader/skeleton-loader.component';

type TemplatePendingAction =
  | { readonly kind: 'DEACTIVATE'; readonly template: TemplateViewDto }
  | { readonly kind: 'PUBLISH'; readonly template: TemplateViewDto; readonly isPremium: boolean };

@Component({
  selector: 'app-admin-templates-tab',
  standalone: true,
  imports: [BadgeComponent, ButtonComponent, EmptyStateCardComponent, SkeletonLoaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-templates-tab.component.html',
  styleUrl: './admin-templates-tab.component.css',
})
export class AdminTemplatesTabComponent {
  readonly templates = input<readonly TemplateViewDto[]>([]);
  readonly loading = input<boolean>(false);
  readonly actionInProgressId = input<string | null>(null);

  readonly publishRequested = output<{ id: string; isPremium: boolean }>();
  readonly deactivateRequested = output<string>();
  readonly refreshRequested = output<void>();

  protected readonly pendingAction = signal<TemplatePendingAction | null>(null);

  protected requestPublish(template: TemplateViewDto, isPremium: boolean): void {
    if (this.isAnyActionBusy()) {
      return;
    }
    this.pendingAction.set({ kind: 'PUBLISH', template, isPremium });
  }

  protected requestDeactivate(template: TemplateViewDto): void {
    if (this.isAnyActionBusy()) {
      return;
    }
    this.pendingAction.set({ kind: 'DEACTIVATE', template });
  }

  protected cancelPendingAction(): void {
    this.pendingAction.set(null);
  }

  protected confirmPendingAction(): void {
    const pending = this.pendingAction();
    if (!pending) {
      return;
    }
    this.pendingAction.set(null);
    if (pending.kind === 'DEACTIVATE') {
      this.deactivateRequested.emit(pending.template.id);
      return;
    }
    this.publishRequested.emit({ id: pending.template.id, isPremium: pending.isPremium });
  }

  protected buttonStateFor(templateId: string): 'idle' | 'loading' | 'disabled' {
    const activeId = this.actionInProgressId();
    if (activeId === templateId) {
      return 'loading';
    }
    return activeId !== null ? 'disabled' : 'idle';
  }

  protected isAnyActionBusy(): boolean {
    return this.actionInProgressId() !== null;
  }
}
