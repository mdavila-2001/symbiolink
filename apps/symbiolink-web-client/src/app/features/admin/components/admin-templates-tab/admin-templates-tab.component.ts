import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import type {
  CreateTemplateCommand,
  TemplateViewDto,
  UpdateTemplateCommand,
} from '../../../../core/models/template-api.model';
import type { TemplateCategory } from '../../../../core/models/theme-template.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { EmptyStateCardComponent } from '../../../../shared/components/view-states/empty-state-card/empty-state-card.component';
import { SkeletonLoaderComponent } from '../../../../shared/components/view-states/skeleton-loader/skeleton-loader.component';

type TemplatePendingAction =
  | { readonly kind: 'DEACTIVATE'; readonly template: TemplateViewDto }
  | { readonly kind: 'PUBLISH'; readonly template: TemplateViewDto; readonly isPremium: boolean };

interface TemplateEditorDraft {
  readonly id: string;
  readonly name: string;
  readonly studioAlias: string;
  readonly description: string;
  readonly category: TemplateCategory;
  readonly isPremium: boolean;
  readonly backgroundColor: string;
  readonly textColor: string;
  readonly accentColor: string;
  readonly buttonBackgroundColor: string;
  readonly buttonTextColor: string;
}

const DEFAULT_DRAFT: TemplateEditorDraft = {
  id: '',
  name: '',
  studioAlias: '',
  description: '',
  category: 'MINIMAL',
  isPremium: false,
  backgroundColor: '#FFFFFF',
  textColor: '#111827',
  accentColor: '#2563EB',
  buttonBackgroundColor: '#111827',
  buttonTextColor: '#FFFFFF',
};

const VALID_CATEGORIES = new Set<TemplateCategory>([
  'MINIMAL',
  'DARK',
  'CREATOR',
  'PROFESSIONAL',
]);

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
  readonly createRequested = output<CreateTemplateCommand>();
  readonly updateRequested = output<{ id: string; command: UpdateTemplateCommand }>();
  readonly refreshRequested = output<void>();

  protected readonly categories: readonly TemplateCategory[] = [
    'MINIMAL',
    'DARK',
    'CREATOR',
    'PROFESSIONAL',
  ];
  protected readonly pendingAction = signal<TemplatePendingAction | null>(null);
  protected readonly creating = signal<boolean>(false);
  protected readonly editingId = signal<string | null>(null);
  protected readonly draft = signal<TemplateEditorDraft>(DEFAULT_DRAFT);

  protected openCreateForm(): void {
    this.editingId.set(null);
    this.creating.set(true);
    this.draft.set(DEFAULT_DRAFT);
  }

  protected openEditForm(template: TemplateViewDto): void {
    this.creating.set(false);
    this.editingId.set(template.id);
    this.draft.set({
      id: template.id,
      name: template.name,
      studioAlias: template.studioAlias,
      description: template.description,
      category: template.category,
      isPremium: template.isPremium,
      backgroundColor: template.tokens.global.backgroundColor,
      textColor: template.tokens.global.textColor,
      accentColor: template.tokens.global.accentColor,
      buttonBackgroundColor: template.tokens.button.backgroundColor,
      buttonTextColor: template.tokens.button.textColor,
    });
  }

  protected closeEditorForm(): void {
    this.creating.set(false);
    this.editingId.set(null);
  }

  protected updateDraftText(field: keyof TemplateEditorDraft, event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) {
      return;
    }
    if (field === 'category') {
      const cat = target.value as TemplateCategory;
      if (VALID_CATEGORIES.has(cat)) {
        this.draft.update((d) => ({ ...d, category: cat }));
      }
      return;
    }
    this.draft.update((d) => ({ ...d, [field]: target.value }));
  }

  protected updateDraftPremium(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.draft.update((d) => ({ ...d, isPremium: target.checked }));
    }
  }

  protected submitCreate(event: Event): void {
    event.preventDefault();
    const d = this.draft();
    const id = d.id.trim().toLowerCase();
    const name = d.name.trim();
    if (!id || !name) {
      return;
    }
    this.createRequested.emit({
      id,
      studioAlias: d.studioAlias.trim() || name,
      name,
      description: d.description.trim(),
      category: d.category,
      isPremium: d.isPremium,
      tokens: this.buildTokensPatch(d),
    });
    this.creating.set(false);
  }

  protected submitEdit(event: Event, template: TemplateViewDto): void {
    event.preventDefault();
    const d = this.draft();
    const name = d.name.trim();
    if (!name) {
      return;
    }
    this.updateRequested.emit({
      id: template.id,
      command: {
        studioAlias: d.studioAlias.trim() || template.studioAlias,
        name,
        description: d.description.trim(),
        category: d.category,
        isPremium: d.isPremium,
        tokens: this.mergeTokensPatch(template, d),
      },
    });
    this.editingId.set(null);
  }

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

  private buildTokensPatch(d: TemplateEditorDraft): CreateTemplateCommand['tokens'] {
    return {
      global: {
        fontFamily: 'Inter, sans-serif',
        backgroundColor: d.backgroundColor,
        textColor: d.textColor,
        accentColor: d.accentColor,
      },
      card: {
        backgroundColor: d.backgroundColor,
        textColor: d.textColor,
        borderWidth: '1px',
        borderColor: d.accentColor,
        borderRadius: '12px',
        shadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1)',
      },
      button: {
        variant: 'SOLID',
        backgroundColor: d.buttonBackgroundColor,
        textColor: d.buttonTextColor,
        borderColor: d.buttonBackgroundColor,
        borderWidth: '1px',
        borderRadius: '8px',
        hoverBackgroundColor: d.accentColor,
        hoverTextColor: d.buttonTextColor,
        hoverBorderColor: d.accentColor,
        hoverScale: 1.02,
      },
      avatar: {
        borderRadius: '9999px',
        borderWidth: '2px',
        borderColor: d.accentColor,
      },
      animation: {
        enabled: true,
        type: 'FADE',
        durationMs: 200,
      },
      backgroundMedia: null,
      customCssVariables: {},
    };
  }

  private mergeTokensPatch(
    template: TemplateViewDto,
    d: TemplateEditorDraft,
  ): UpdateTemplateCommand['tokens'] {
    return {
      ...template.tokens,
      global: {
        ...template.tokens.global,
        backgroundColor: d.backgroundColor,
        textColor: d.textColor,
        accentColor: d.accentColor,
      },
      button: {
        ...template.tokens.button,
        backgroundColor: d.buttonBackgroundColor,
        textColor: d.buttonTextColor,
      },
    };
  }
}
