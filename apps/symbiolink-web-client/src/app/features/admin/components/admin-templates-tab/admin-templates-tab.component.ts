import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import type {
  CreateTemplateCommand,
  TemplateViewDto,
  UpdateTemplateCommand,
} from '../../../../core/models/template-api.model';
import {
  type AnimationType,
  type ButtonVariant,
  type TemplateCategory,
  type TemplateTokens,
} from '../../../../core/models/theme-template.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { EmptyStateCardComponent } from '../../../../shared/components/view-states/empty-state-card/empty-state-card.component';
import { SkeletonLoaderComponent } from '../../../../shared/components/view-states/skeleton-loader/skeleton-loader.component';
import { AdminTemplatePreviewComponent } from '../admin-template-preview/admin-template-preview.component';
import {
  ANIMATION_TYPES,
  buildCreateCommandFromDraft,
  buildUpdateCommandFromDraft,
  BUTTON_VARIANTS,
  DEFAULT_TEMPLATE_DRAFT,
  draftFromTemplate,
  parseTemplateJsonToDraft,
  STUDIO_FONT_OPTIONS,
  type TemplateEditorDraft,
  type TemplateMediaTarget,
  type TemplateMediaUploadedPayload,
  type TemplateMediaUploadEvent,
  type TemplateStudioSection,
  tokensFromDraft,
} from './admin-template-draft.model';

type TemplatePendingAction =
  | { readonly kind: 'DEACTIVATE'; readonly template: TemplateViewDto }
  | { readonly kind: 'PUBLISH'; readonly template: TemplateViewDto; readonly isPremium: boolean };

const VALID_CATEGORIES = new Set<TemplateCategory>([
  'MINIMAL',
  'DARK',
  'CREATOR',
  'PROFESSIONAL',
]);

@Component({
  selector: 'app-admin-templates-tab',
  standalone: true,
  imports: [
    BadgeComponent,
    ButtonComponent,
    EmptyStateCardComponent,
    SkeletonLoaderComponent,
    AdminTemplatePreviewComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-templates-tab.component.html',
  styleUrl: './admin-templates-tab.component.css',
})
export class AdminTemplatesTabComponent {
  readonly templates = input<readonly TemplateViewDto[]>([]);
  readonly loading = input<boolean>(false);
  readonly actionInProgressId = input<string | null>(null);
  readonly uploadingMediaTarget = input<TemplateMediaTarget | null>(null);
  readonly uploadedMedia = input<TemplateMediaUploadedPayload | null>(null);

  readonly publishRequested = output<{ id: string; isPremium: boolean }>();
  readonly deactivateRequested = output<string>();
  readonly createRequested = output<CreateTemplateCommand>();
  readonly updateRequested = output<{ id: string; command: UpdateTemplateCommand }>();
  readonly refreshRequested = output<void>();
  readonly mediaUploadRequested = output<TemplateMediaUploadEvent>();

  protected readonly categories: readonly TemplateCategory[] = [
    'MINIMAL',
    'DARK',
    'CREATOR',
    'PROFESSIONAL',
  ];
  protected readonly fontOptions = STUDIO_FONT_OPTIONS;
  protected readonly buttonVariants = BUTTON_VARIANTS;
  protected readonly animationTypes = ANIMATION_TYPES;

  protected readonly pendingAction = signal<TemplatePendingAction | null>(null);
  protected readonly creating = signal<boolean>(false);
  protected readonly editingId = signal<string | null>(null);
  protected readonly activeSection = signal<TemplateStudioSection>('IDENTITY');
  protected readonly draft = signal<TemplateEditorDraft>(DEFAULT_TEMPLATE_DRAFT);
  protected readonly jsonInput = signal<string>('');
  protected readonly jsonStatus = signal<string | null>(null);

  protected readonly previewTokens = computed<TemplateTokens>(() => tokensFromDraft(this.draft()));
  protected readonly isStudioOpen = computed<boolean>(
    () => this.creating() || this.editingId() !== null,
  );
  protected readonly editingTemplate = computed<TemplateViewDto | undefined>(() => {
    const id = this.editingId();
    return id ? this.templates().find((item) => item.id === id) : undefined;
  });

  private lastHandledUploadSeq = -1;

  constructor() {
    effect(() => {
      const uploaded = this.uploadedMedia();
      if (!uploaded || uploaded.seq === this.lastHandledUploadSeq) {
        return;
      }
      this.lastHandledUploadSeq = uploaded.seq;
      this.applyUploadedMediaUrl(uploaded.target, uploaded.url);
    });
  }

  protected openCreateForm(): void {
    this.editingId.set(null);
    this.creating.set(true);
    this.activeSection.set('IDENTITY');
    this.jsonInput.set('');
    this.jsonStatus.set(null);
    this.draft.set(DEFAULT_TEMPLATE_DRAFT);
  }

  protected openEditForm(template: TemplateViewDto): void {
    this.creating.set(false);
    this.editingId.set(template.id);
    this.activeSection.set('IDENTITY');
    this.jsonInput.set(JSON.stringify(template.tokens, null, 2));
    this.jsonStatus.set(null);
    this.draft.set(draftFromTemplate(template));
  }

  protected closeEditorForm(): void {
    this.creating.set(false);
    this.editingId.set(null);
    this.jsonStatus.set(null);
  }

  protected setSection(section: TemplateStudioSection): void {
    this.activeSection.set(section);
  }

  protected updateDraftText(field: keyof TemplateEditorDraft, event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) {
      return;
    }
    this.applyFieldValue(field, target.value);
  }

  protected updateDraftCheck(
    field: 'isPremium' | 'animationEnabled' | 'backgroundMediaEnabled',
    event: Event,
  ): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.draft.update((d) => ({ ...d, [field]: target.checked }));
    }
  }

  protected updateJsonInput(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLTextAreaElement) {
      this.jsonInput.set(target.value);
      this.jsonStatus.set(null);
    }
  }

  protected importJsonDraft(): void {
    const result = parseTemplateJsonToDraft(this.jsonInput(), this.draft());
    if (!result.ok) {
      this.jsonStatus.set(result.error);
      return;
    }
    this.draft.set(result.draft);
    this.jsonStatus.set('JSON validado y aplicado en el estudio en vivo.');
  }

  protected handleMediaFileSelected(target: TemplateMediaTarget, event: Event): void {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || !input.files || input.files.length === 0) {
      return;
    }
    const file = input.files[0];
    input.value = '';
    this.mediaUploadRequested.emit({ target, file });
  }

  protected submitStudio(event: Event): void {
    event.preventDefault();
    const editing = this.editingTemplate();
    if (editing) {
      if (!this.draft().name.trim()) {
        return;
      }
      this.updateRequested.emit({
        id: editing.id,
        command: buildUpdateCommandFromDraft(editing, this.draft()),
      });
      this.editingId.set(null);
      return;
    }
    const d = this.draft();
    if (!d.id.trim() || !d.name.trim()) {
      return;
    }
    this.createRequested.emit(buildCreateCommandFromDraft(d));
    this.creating.set(false);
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

  private applyUploadedMediaUrl(target: TemplateMediaTarget, url: string): void {
    if (target === 'preview') {
      this.draft.update((d) => ({ ...d, previewImageUrl: url }));
      return;
    }
    this.draft.update((d) => ({
      ...d,
      backgroundMediaEnabled: true,
      backgroundMediaType: 'IMAGE',
      backgroundMediaUrl: url,
    }));
  }

  private applyFieldValue(field: keyof TemplateEditorDraft, value: string): void {
    if (field === 'category') {
      const cat = value as TemplateCategory;
      if (VALID_CATEGORIES.has(cat)) {
        this.draft.update((d) => ({ ...d, category: cat }));
      }
      return;
    }
    if (field === 'buttonVariant' && BUTTON_VARIANTS.includes(value as ButtonVariant)) {
      this.draft.update((d) => ({ ...d, buttonVariant: value as ButtonVariant }));
      return;
    }
    if (field === 'animationType' && ANIMATION_TYPES.includes(value as AnimationType)) {
      this.draft.update((d) => ({ ...d, animationType: value as AnimationType }));
      return;
    }
    this.draft.update((d) => ({ ...d, [field]: value }));
  }
}
