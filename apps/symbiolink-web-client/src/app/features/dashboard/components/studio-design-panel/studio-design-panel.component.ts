import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal, untracked } from '@angular/core';
import type { CustomTemplateDto } from '../../../../core/models/custom-template-api.model';
import {
  BUTTON_VARIANTS,
  STUDIO_FONT_OPTIONS,
  type ButtonVariant,
  type TemplateTokens,
  type ThemeTemplate,
} from '../../../../core/models/theme-template.model';
import { UNLIMITED_LIMIT_MARKER } from '../../../../core/models/plan.model';
import type { PlanCode } from '../../../../core/models/view-state.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { FileInputComponent } from '../../../../shared/components/atoms/file-input/file-input.component';
import { PanelComponent } from '../../../../shared/components/molecules/panel/panel.component';

const MAX_BG_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp';

/**
 * Panel de personalización visual estilo Canva (fuentes, paleta, variantes de botón, fondo y diseños
 * guardados) con vista previa instantánea. Es una función de pago: sin cuota de diseños propios
 * (plan BASICO) el panel queda bloqueado, sin edición ni vista previa, y solo ofrece pasar a PRO o ULTRA.
 */
@Component({
  selector: 'app-studio-design-panel',
  standalone: true,
  imports: [PanelComponent, BadgeComponent, ButtonComponent, FileInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './studio-design-panel.component.html',
  styleUrl: './studio-design-panel.component.css',
})
export class StudioDesignPanelComponent {
  readonly baseTheme = input.required<ThemeTemplate>();
  readonly activeTokens = input.required<TemplateTokens>();
  readonly customTemplates = input<readonly CustomTemplateDto[]>([]);
  readonly activeCustomTemplateId = input<string | null | undefined>(null);
  readonly maxCustomTemplates = input<number>(0);
  readonly saving = input<boolean>(false);
  readonly uploadingImage = input<boolean>(false);
  readonly uploadedBgUrl = input<string | null>(null);
  readonly currentPlan = input<PlanCode>('BASICO');

  readonly tokensPreviewed = output<TemplateTokens | null>();
  readonly customTemplateSaved = output<{
    readonly id?: string;
    readonly name: string;
    readonly baseTemplateId: string;
    readonly tokens: TemplateTokens;
  }>();
  readonly customTemplateApplied = output<string>();
  readonly customTemplateDeleted = output<string>();
  readonly resetToBaseRequested = output<void>();
  readonly backgroundUploadRequested = output<File>();
  readonly upgradeRequested = output<PlanCode>();

  protected readonly draftTokens = signal<TemplateTokens | null>(null);
  protected readonly templateName = signal<string>('Mi estilo personalizado');
  protected readonly designError = signal<string | null>(null);
  protected readonly fontOptions = STUDIO_FONT_OPTIONS;
  protected readonly buttonVariants = BUTTON_VARIANTS;
  protected readonly maxBgImageBytes = MAX_BG_IMAGE_BYTES;
  protected readonly imageAccept = ALLOWED_IMAGE_ACCEPT;

  protected readonly tokens = computed<TemplateTokens>(() => this.draftTokens() ?? this.activeTokens());
  protected readonly canSaveCustom = computed<boolean>(() => {
    const limit = this.maxCustomTemplates();
    return limit > 0 || limit === UNLIMITED_LIMIT_MARKER;
  });
  protected readonly locked = computed<boolean>(() => !this.canSaveCustom());
  protected readonly quotaBadge = computed<string>(() => {
    const limit = this.maxCustomTemplates();
    if (limit === 0) {
      return 'Solo Pro / Ultra';
    }
    return `${this.customTemplates().length}/${limit === -1 ? '∞' : limit} diseños`;
  });

  constructor() {
    effect(() => {
      const activeId = this.activeCustomTemplateId();
      const matched = activeId ? this.customTemplates().find((item) => item.id === activeId) : undefined;
      if (matched) {
        this.templateName.set(matched.name);
      }
      this.draftTokens.set(null);
    });
    effect(() => {
      const uploadedUrl = this.uploadedBgUrl();
      if (!uploadedUrl) {
        return;
      }
      // untracked: commitPreview escribe draftTokens, que tokens() lee; sin esto el efecto se re-dispara sin fin.
      const next: TemplateTokens = {
        ...untracked(() => this.tokens()),
        backgroundMedia: { type: 'IMAGE', url: uploadedUrl, opacity: 0.9, blur: 0 },
      };
      untracked(() => this.commitPreview(next));
    });
  }

  protected updateGlobal(field: 'fontFamily' | 'backgroundColor' | 'textColor' | 'accentColor', event: Event): void {
    const value = readControlValue(event);
    if (!value) {
      return;
    }
    this.commitPreview({
      ...this.tokens(),
      global: { ...this.tokens().global, [field]: value },
    });
  }

  protected updateCard(
    field: 'backgroundColor' | 'textColor' | 'borderColor' | 'borderRadius' | 'shadow',
    event: Event,
  ): void {
    const value = readControlValue(event);
    if (!value) {
      return;
    }
    this.commitPreview({
      ...this.tokens(),
      card: { ...this.tokens().card, [field]: value },
    });
  }

  protected selectButtonVariant(variant: ButtonVariant): void {
    this.commitPreview({
      ...this.tokens(),
      button: { ...this.tokens().button, variant },
    });
  }

  protected updateButton(
    field: 'backgroundColor' | 'textColor' | 'borderColor' | 'borderRadius',
    event: Event,
  ): void {
    const value = readControlValue(event);
    if (!value) {
      return;
    }
    this.commitPreview({
      ...this.tokens(),
      button: { ...this.tokens().button, [field]: value },
    });
  }

  protected updateAvatar(field: 'borderRadius' | 'borderColor', event: Event): void {
    const value = readControlValue(event);
    if (!value) {
      return;
    }
    this.commitPreview({
      ...this.tokens(),
      avatar: { ...this.tokens().avatar, [field]: value },
    });
  }

  protected updateGradientPreset(event: Event): void {
    const url = readControlValue(event);
    const nextMedia = url
      ? ({ type: 'GRADIENT', url, opacity: 1, blur: 0 } as const)
      : undefined;
    const isDarkGradient = url.includes('#0F172A');
    const currentGlobal = this.tokens().global;
    let nextTextColor = currentGlobal.textColor;
    if (isDarkGradient) {
      nextTextColor = '#F8FAFC';
    } else if (currentGlobal.textColor.toUpperCase() === '#F8FAFC') {
      nextTextColor = '#111827';
    }
    this.commitPreview({
      ...this.tokens(),
      global: { ...currentGlobal, textColor: nextTextColor },
      backgroundMedia: nextMedia,
    });
  }

  protected clearBackgroundMedia(): void {
    const currentGlobal = this.tokens().global;
    const nextTextColor =
      currentGlobal.textColor.toUpperCase() === '#F8FAFC' &&
      currentGlobal.backgroundColor.toUpperCase() === '#FFFFFF'
        ? '#111827'
        : currentGlobal.textColor;
    this.commitPreview({
      ...this.tokens(),
      global: { ...currentGlobal, textColor: nextTextColor },
      backgroundMedia: undefined,
    });
  }

  protected updateTemplateName(event: Event): void {
    if (this.locked()) {
      return;
    }
    this.templateName.set(readControlValue(event));
    this.designError.set(null);
  }

  protected saveDesign(asNew: boolean): void {
    if (!this.canSaveCustom()) {
      this.upgradeRequested.emit('PRO');
      return;
    }
    const name = this.templateName().trim();
    if (name.length < 2) {
      this.designError.set('El nombre del diseño debe tener al menos 2 caracteres.');
      return;
    }
    const existingId = !asNew ? (this.activeCustomTemplateId() ?? undefined) : undefined;
    this.customTemplateSaved.emit({
      ...(existingId ? { id: existingId } : {}),
      name,
      baseTemplateId: this.baseTheme().id,
      tokens: this.tokens(),
    });
  }

  protected resetToBase(): void {
    this.draftTokens.set(null);
    this.templateName.set('Mi estilo personalizado');
    this.designError.set(null);
    this.tokensPreviewed.emit(null);
    this.resetToBaseRequested.emit();
  }

  private commitPreview(next: TemplateTokens): void {
    if (this.locked()) {
      return;
    }
    this.draftTokens.set(next);
    this.tokensPreviewed.emit(next);
  }
}

function readControlValue(event: Event): string {
  const target = event.target;
  if (
    target instanceof HTMLInputElement ||
    target instanceof HTMLSelectElement ||
    target instanceof HTMLTextAreaElement
  ) {
    return target.value;
  }
  return '';
}
