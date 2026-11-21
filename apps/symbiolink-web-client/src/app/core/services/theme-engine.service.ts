import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { TemplateViewDto } from '../models/template-api.model';
import {
  DEFAULT_TEMPLATE_ID,
  TemplateCategoryFilter,
  TemplateId,
  TemplateTokens,
  ThemeTemplate,
  toThemeCssVariables,
} from '../models/theme-template.model';
import { TemplateApiClient } from './template-api.client';

const HEX_COLOR_REGEX = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{8})$/;

const FOUNDATIONAL_TEMPLATES: readonly ThemeTemplate[] = [
  {
    id: 'minimal',
    studioAlias: 'Archival Porcelain',
    name: 'Minimalist Clean',
    description: 'Tema blanco y negro minimalista y de alto rendimiento',
    category: 'MINIMAL',
    isPremium: false,
    active: true,
    version: 1,
    previewImageUrl: 'https://assets.symbiolink.io/templates/minimal-preview.webp',
    tokens: {
      global: {
        fontFamily: 'Plus Jakarta Sans, Inter, sans-serif',
        backgroundColor: '#FAF9F5',
        textColor: '#14181F',
        accentColor: '#4F46E5',
      },
      card: {
        backgroundColor: '#FFFFFF',
        textColor: '#14181F',
        borderWidth: '1px',
        borderColor: '#E4E2DA',
        borderRadius: '16px',
        shadow: '0 1px 3px 0 rgba(20, 24, 31, 0.05)',
      },
      button: {
        variant: 'SOLID',
        backgroundColor: '#4F46E5',
        textColor: '#FFFFFF',
        borderColor: '#4F46E5',
        borderWidth: '1px',
        borderRadius: '14px',
        hoverBackgroundColor: '#4338CA',
        hoverTextColor: '#FFFFFF',
        hoverBorderColor: '#4338CA',
        hoverScale: 1.02,
      },
      avatar: { borderRadius: '9999px', borderWidth: '2px', borderColor: '#E4E2DA' },
      animation: { enabled: true, type: 'FADE', durationMs: 200 },
      backgroundMedia: undefined,
      customCssVariables: {},
    },
  },
  {
    id: 'dark',
    studioAlias: 'Carbon Slate Studio',
    name: 'Dark Mode',
    description: 'Tema oscuro de alto contraste con acento esmeralda',
    category: 'DARK',
    isPremium: false,
    active: true,
    version: 1,
    previewImageUrl: 'https://assets.symbiolink.io/templates/dark-preview.webp',
    tokens: {
      global: {
        fontFamily: 'Inter, sans-serif',
        backgroundColor: '#0B0F19',
        textColor: '#F3F4F6',
        accentColor: '#10B981',
      },
      card: {
        backgroundColor: '#111827',
        textColor: '#F3F4F6',
        borderWidth: '1px',
        borderColor: '#1F2937',
        borderRadius: '12px',
        shadow: '0 4px 6px -1px rgba(0, 0, 0, 0.5)',
      },
      button: {
        variant: 'SOLID',
        backgroundColor: '#10B981',
        textColor: '#0B0F19',
        borderColor: '#10B981',
        borderWidth: '1px',
        borderRadius: '8px',
        hoverBackgroundColor: '#059669',
        hoverTextColor: '#FFFFFF',
        hoverBorderColor: '#059669',
        hoverScale: 1.02,
      },
      avatar: { borderRadius: '9999px', borderWidth: '2px', borderColor: '#10B981' },
      animation: { enabled: true, type: 'FADE', durationMs: 200 },
      backgroundMedia: undefined,
      customCssVariables: {},
    },
  },
  {
    id: 'creator',
    studioAlias: 'Estudio Creador',
    name: 'Creator Vibrant',
    description: 'Diseño vibrante para creadores de contenido con micro-animaciones',
    category: 'CREATOR',
    isPremium: true,
    active: true,
    version: 1,
    previewImageUrl: 'https://assets.symbiolink.io/templates/creator-preview.webp',
    tokens: {
      global: {
        fontFamily: 'Plus Jakarta Sans, sans-serif',
        backgroundColor: '#FDF2F8',
        textColor: '#1F2937',
        accentColor: '#EC4899',
      },
      card: {
        backgroundColor: '#FFFFFF',
        textColor: '#1F2937',
        borderWidth: '1px',
        borderColor: '#FBCFE8',
        borderRadius: '20px',
        shadow: '0 8px 16px -4px rgba(236, 72, 153, 0.25)',
      },
      button: {
        variant: 'SOFT',
        backgroundColor: '#EC4899',
        textColor: '#FFFFFF',
        borderColor: '#EC4899',
        borderWidth: '1px',
        borderRadius: '9999px',
        hoverBackgroundColor: '#DB2777',
        hoverTextColor: '#FFFFFF',
        hoverBorderColor: '#DB2777',
        hoverScale: 1.05,
      },
      avatar: { borderRadius: '9999px', borderWidth: '3px', borderColor: '#EC4899' },
      animation: { enabled: true, type: 'BOUNCE', durationMs: 350 },
      backgroundMedia: undefined,
      customCssVariables: {},
    },
  },
  {
    id: 'professional',
    studioAlias: 'Executive Slate',
    name: 'Professional Corporate',
    description: 'Paleta corporativa sobria con tipografía serif clásica',
    category: 'PROFESSIONAL',
    isPremium: true,
    active: true,
    version: 1,
    previewImageUrl: 'https://assets.symbiolink.io/templates/professional-preview.webp',
    tokens: {
      global: {
        fontFamily: 'Merriweather, serif',
        backgroundColor: '#F8FAFC',
        textColor: '#0F172A',
        accentColor: '#1E3A8A',
      },
      card: {
        backgroundColor: '#E2E8F0',
        textColor: '#0F172A',
        borderWidth: '1px',
        borderColor: '#CBD5E1',
        borderRadius: '4px',
        shadow: '0 1px 2px 0 rgba(15, 23, 42, 0.08)',
      },
      button: {
        variant: 'OUTLINE',
        backgroundColor: '#1E3A8A',
        textColor: '#FFFFFF',
        borderColor: '#1E3A8A',
        borderWidth: '1px',
        borderRadius: '4px',
        hoverBackgroundColor: '#1E3A8A',
        hoverTextColor: '#FFFFFF',
        hoverBorderColor: '#1E3A8A',
        hoverScale: 1,
      },
      avatar: { borderRadius: '8px', borderWidth: '2px', borderColor: '#1E3A8A' },
      animation: { enabled: false, type: 'NONE', durationMs: 0 },
      backgroundMedia: undefined,
      customCssVariables: {},
    },
  },
];

@Injectable({ providedIn: 'root' })
export class ThemeEngineService {
  private readonly templateApi = inject(TemplateApiClient, { optional: true });

  readonly catalog = signal<readonly ThemeTemplate[]>(FOUNDATIONAL_TEMPLATES);
  readonly remoteCatalogSynced = signal<boolean>(false);

  hasTemplate(templateId: TemplateId): boolean {
    const normalized = templateId.trim().toLowerCase();
    return this.catalog().some((item) => item.id === normalized);
  }

  findById(templateId: TemplateId): ThemeTemplate {
    const normalized = templateId.trim().toLowerCase();
    const match = this.catalog().find((item) => item.id === normalized);
    if (match !== undefined) {
      return match;
    }
    return this.catalog().find((item) => item.id === DEFAULT_TEMPLATE_ID) ?? FOUNDATIONAL_TEMPLATES[0];
  }

  async syncCatalog(): Promise<void> {
    if (!this.templateApi) {
      return;
    }
    try {
      const dtos = await firstValueFrom(this.templateApi.listTemplates());
      const valid = dtos
        .filter((dto) => dto.active)
        .map((dto) => this.toSanitizedThemeTemplate(dto))
        .filter((item): item is ThemeTemplate => item !== null);
      if (valid.length === 0) {
        return;
      }
      const hasMinimal = valid.some((item) => item.id === DEFAULT_TEMPLATE_ID);
      this.catalog.set(hasMinimal ? valid : [FOUNDATIONAL_TEMPLATES[0], ...valid]);
      this.remoteCatalogSynced.set(true);
    } catch {
      // Mantiene los temas fundacionales locales como respaldo si ms-template no responde.
    }
  }

  registerRemoteTemplate(dto: TemplateViewDto): void {
    if (!dto.active) {
      return;
    }
    const mapped = this.toSanitizedThemeTemplate(dto);
    if (!mapped) {
      return;
    }
    this.catalog.update((current) => [
      ...current.filter((item) => item.id !== mapped.id),
      mapped,
    ]);
  }

  async ensureTemplateLoaded(templateId: TemplateId): Promise<void> {
    const normalized = templateId.trim().toLowerCase();
    if (!this.templateApi || !normalized || this.hasTemplate(normalized)) {
      return;
    }
    try {
      const dto = await firstValueFrom(this.templateApi.getTemplateByCode(normalized));
      this.registerRemoteTemplate(dto);
    } catch {
      // Fallback limpio al tema minimal si el código no existe en ms-template.
    }
  }

  private toSanitizedThemeTemplate(dto: TemplateViewDto): ThemeTemplate | null {
    const tokens: TemplateTokens = {
      ...dto.tokens,
      backgroundMedia: dto.tokens.backgroundMedia ?? undefined,
    };
    if (!this.isValidJsonSchemaTokens(tokens)) {
      return null;
    }
    return {
      ...dto,
      id: dto.id.trim().toLowerCase(),
      tokens,
    };
  }

  filterByCategory(category: TemplateCategoryFilter): readonly ThemeTemplate[] {
    if (category === 'ALL') {
      return this.catalog();
    }
    return this.catalog().filter((item) => item.category === category);
  }

  isValidJsonSchemaTokens(tokens: TemplateTokens): boolean {
    const colors = [
      tokens.global.backgroundColor,
      tokens.global.textColor,
      tokens.global.accentColor,
      tokens.card.backgroundColor,
      tokens.card.textColor,
      tokens.card.borderColor,
      tokens.button.backgroundColor,
      tokens.button.textColor,
      tokens.button.hoverBackgroundColor,
      tokens.button.hoverTextColor,
      tokens.avatar.borderColor,
    ];
    return colors.every((hex) => HEX_COLOR_REGEX.test(hex));
  }

  toCssVariablesMap(tokens: TemplateTokens): Readonly<Record<string, string>> {
    return toThemeCssVariables(tokens);
  }
}
