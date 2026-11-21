import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import type { PlanCode } from '../../../../core/models/view-state.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';

const UNLIMITED_MARKER = -1;
const MIN_QUOTA_VALUE = 1;

export interface PlanTierConfig {
  readonly code: PlanCode;
  readonly name: string;
  readonly priceLabel: string;
  readonly maxProfiles: number;
  readonly maxActiveLinks: number;
  readonly maxCustomTemplates?: number;
  readonly premiumTemplates: boolean;
  readonly removeBranding: boolean;
  readonly scheduledLinks: boolean;
  readonly advancedAnalytics: boolean;
}

export interface TierLimitsUpdateEvent {
  readonly tier: PlanCode;
  readonly maxProfiles: number;
  readonly maxActiveLinks: number;
  readonly maxCustomTemplates?: number;
}

interface TierDraft {
  readonly maxProfiles: string;
  readonly maxActiveLinks: string;
  readonly maxCustomTemplates: string;
}

export const DEFAULT_TIERS_CONFIG: readonly PlanTierConfig[] = [
  {
    code: 'BASICO',
    name: 'Plan Básico',
    priceLabel: '$0.00 / mes',
    maxProfiles: 1,
    maxActiveLinks: 5,
    maxCustomTemplates: 0,
    premiumTemplates: false,
    removeBranding: false,
    scheduledLinks: false,
    advancedAnalytics: false,
  },
  {
    code: 'PRO',
    name: 'Plan Pro',
    priceLabel: '$9.99 / mes',
    maxProfiles: 10,
    maxActiveLinks: UNLIMITED_MARKER,
    maxCustomTemplates: 1,
    premiumTemplates: true,
    removeBranding: true,
    scheduledLinks: true,
    advancedAnalytics: true,
  },
  {
    code: 'ULTRA',
    name: 'Plan Ultra',
    priceLabel: '$29.99 / mes',
    maxProfiles: 20,
    maxActiveLinks: UNLIMITED_MARKER,
    maxCustomTemplates: 5,
    premiumTemplates: true,
    removeBranding: true,
    scheduledLinks: true,
    advancedAnalytics: true,
  },
];

function buildDraftMap(
  list: readonly PlanTierConfig[],
): Readonly<Record<PlanCode, TierDraft>> {
  const result = {} as Record<PlanCode, TierDraft>;
  for (const tier of list) {
    result[tier.code] = {
      maxProfiles: String(tier.maxProfiles),
      maxActiveLinks: String(tier.maxActiveLinks),
      maxCustomTemplates: String(tier.maxCustomTemplates ?? 0),
    };
  }
  return result;
}

function parseStrictInt(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^-?\d+$/.test(trimmed)) {
    return null;
  }
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function validateTierDraft(draft: TierDraft | undefined): string | null {
  if (!draft) {
    return 'Valores no inicializados.';
  }
  const profiles = parseStrictInt(draft.maxProfiles);
  if (profiles === null || profiles < MIN_QUOTA_VALUE) {
    return 'Perfiles máximos debe ser un entero >= 1.';
  }
  const links = parseStrictInt(draft.maxActiveLinks);
  if (links === null || (links !== UNLIMITED_MARKER && links < MIN_QUOTA_VALUE)) {
    return 'Enlaces activos debe ser >= 1 o -1 para ilimitados.';
  }
  const custom = parseStrictInt(draft.maxCustomTemplates);
  if (custom === null || (custom !== UNLIMITED_MARKER && custom < 0)) {
    return 'Plantillas personalizadas debe ser >= 0 o -1 para ilimitadas.';
  }
  return null;
}

@Component({
  selector: 'app-admin-plans-tab',
  standalone: true,
  imports: [BadgeComponent, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-plans-tab.component.html',
  styleUrl: './admin-plans-tab.component.css',
})
export class AdminPlansTabComponent {
  readonly tiers = input<readonly PlanTierConfig[]>(DEFAULT_TIERS_CONFIG);
  readonly savingTier = input<PlanCode | null>(null);
  readonly limitsUpdated = output<TierLimitsUpdateEvent>();

  protected readonly drafts = signal<Readonly<Record<PlanCode, TierDraft>>>(
    buildDraftMap(DEFAULT_TIERS_CONFIG),
  );
  protected readonly validationErrors = signal<Partial<Readonly<Record<PlanCode, string>>>>({});

  protected readonly hasPendingSave = computed<boolean>(() => this.savingTier() !== null);

  constructor() {
    effect(() => {
      this.drafts.set(buildDraftMap(this.tiers()));
      this.validationErrors.set({});
    });
  }

  protected updateDraftField(
    tierCode: PlanCode,
    field: keyof TierDraft,
    event: Event,
  ): void {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) {
      return;
    }
    this.drafts.update((current) => ({
      ...current,
      [tierCode]: { ...current[tierCode], [field]: target.value },
    }));
    this.clearErrorFor(tierCode);
  }

  protected draftOf(tierCode: PlanCode): TierDraft {
    return (
      this.drafts()[tierCode] ?? {
        maxProfiles: '1',
        maxActiveLinks: '5',
        maxCustomTemplates: '0',
      }
    );
  }

  protected errorOf(tierCode: PlanCode): string | null {
    return this.validationErrors()[tierCode] ?? null;
  }

  protected formatDraftLimitHint(rawLinks: string): string {
    const parsed = parseStrictInt(rawLinks);
    return parsed === UNLIMITED_MARKER ? 'Ilimitados' : `${rawLinks} enlaces`;
  }

  protected formatCustomHint(rawCustom: string): string {
    const parsed = parseStrictInt(rawCustom);
    return parsed === UNLIMITED_MARKER ? 'Ilimitadas' : `${rawCustom} máx.`;
  }

  protected submitTierLimits(tierCode: PlanCode): void {
    const draft = this.drafts()[tierCode];
    const error = validateTierDraft(draft);
    if (error !== null) {
      this.validationErrors.update((prev) => ({ ...prev, [tierCode]: error }));
      return;
    }
    const maxProfiles = parseStrictInt(draft.maxProfiles) ?? MIN_QUOTA_VALUE;
    const maxActiveLinks = parseStrictInt(draft.maxActiveLinks) ?? MIN_QUOTA_VALUE;
    const maxCustomTemplates = parseStrictInt(draft.maxCustomTemplates) ?? 0;
    this.limitsUpdated.emit({
      tier: tierCode,
      maxProfiles,
      maxActiveLinks,
      maxCustomTemplates,
    });
  }

  private clearErrorFor(tierCode: PlanCode): void {
    this.validationErrors.update((prev) => {
      if (!(tierCode in prev)) {
        return prev;
      }
      const next = { ...prev };
      delete next[tierCode];
      return next;
    });
  }
}
