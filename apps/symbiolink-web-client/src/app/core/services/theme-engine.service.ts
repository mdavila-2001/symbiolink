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
        textColor: '#F8FAFC',
        accentColor: '#10B981',
      },
      card: {
        backgroundColor: '#111827',
        textColor: '#F8FAFC',
        borderWidth: '1px',
        borderColor: '#1E293B',
        borderRadius: '12px',
        shadow: '0 4px 10px -2px rgba(0, 0, 0, 0.5)',
      },
      button: {
        variant: 'SOLID',
        backgroundColor: '#10B981',
        textColor: '#052E16',
        borderColor: '#10B981',
        borderWidth: '1px',
        borderRadius: '8px',
        hoverBackgroundColor: '#34D399',
        hoverTextColor: '#052E16',
        hoverBorderColor: '#34D399',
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
        backgroundColor: '#FFF1F2',
        textColor: '#1F2937',
        accentColor: '#E11D48',
      },
      card: {
        backgroundColor: '#FFFFFF',
        textColor: '#1F2937',
        borderWidth: '1px',
        borderColor: '#FECDD3',
        borderRadius: '20px',
        shadow: '0 8px 18px -4px rgba(225, 29, 72, 0.18)',
      },
      button: {
        variant: 'SOFT',
        backgroundColor: '#BE123C',
        textColor: '#FFFFFF',
        borderColor: '#BE123C',
        borderWidth: '1px',
        borderRadius: '9999px',
        hoverBackgroundColor: '#9F1239',
        hoverTextColor: '#FFFFFF',
        hoverBorderColor: '#9F1239',
        hoverScale: 1.04,
      },
      avatar: { borderRadius: '9999px', borderWidth: '3px', borderColor: '#E11D48' },
      animation: { enabled: true, type: 'BOUNCE', durationMs: 320 },
      backgroundMedia: {
        type: 'GRADIENT',
        url: 'radial-gradient(circle at top right, #FFE4E6 0%, #FFF1F2 55%, #FFFFFF 100%)',
        opacity: 1,
        blur: 0,
      },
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
        backgroundColor: '#FFFFFF',
        textColor: '#0F172A',
        borderWidth: '1px',
        borderColor: '#CBD5E1',
        borderRadius: '4px',
        shadow: '0 1px 2px 0 rgba(15, 23, 42, 0.08)',
      },
      button: {
        variant: 'OUTLINE',
        backgroundColor: '#FFFFFF',
        textColor: '#1E3A8A',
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
  {
    id: 'obsidian-neon',
    studioAlias: 'Obsidian Neon',
    name: 'Obsidian Neon',
    description: 'Estética tecnológica oscura con acentos cian eléctricos y halo radial',
    category: 'DARK',
    isPremium: true,
    active: true,
    version: 1,
    previewImageUrl: 'https://assets.symbiolink.io/templates/obsidian-neon-preview.webp',
    tokens: {
      global: {
        fontFamily: 'Plus Jakarta Sans, sans-serif',
        backgroundColor: '#05070E',
        textColor: '#F8FAFC',
        accentColor: '#38BDF8',
      },
      card: {
        backgroundColor: '#0F172A',
        textColor: '#F8FAFC',
        borderWidth: '1px',
        borderColor: '#1E3A5F',
        borderRadius: '14px',
        shadow: '0 12px 28px -8px rgba(56, 189, 248, 0.2)',
      },
      button: {
        variant: 'OUTLINE',
        backgroundColor: '#0F172A',
        textColor: '#38BDF8',
        borderColor: '#38BDF8',
        borderWidth: '1px',
        borderRadius: '10px',
        hoverBackgroundColor: '#38BDF8',
        hoverTextColor: '#05070E',
        hoverBorderColor: '#38BDF8',
        hoverScale: 1.03,
      },
      avatar: { borderRadius: '9999px', borderWidth: '2px', borderColor: '#38BDF8' },
      animation: { enabled: true, type: 'PULSE', durationMs: 1200 },
      backgroundMedia: {
        type: 'GRADIENT',
        url: 'radial-gradient(circle at 20% 0%, #0C4A6E 0%, #05070E 60%)',
        opacity: 0.9,
        blur: 0,
      },
      customCssVariables: {},
    },
  },
  {
    id: 'sunset-editorial',
    studioAlias: 'Sunset Editorial',
    name: 'Sunset Editorial',
    description: 'Lienzo cálido editorial con acentos terracota y tipografía serif',
    category: 'CREATOR',
    isPremium: true,
    active: true,
    version: 1,
    previewImageUrl: 'https://assets.symbiolink.io/templates/sunset-editorial-preview.webp',
    tokens: {
      global: {
        fontFamily: 'Merriweather, serif',
        backgroundColor: '#FFF7ED',
        textColor: '#291509',
        accentColor: '#C2410C',
      },
      card: {
        backgroundColor: '#FFFFFF',
        textColor: '#291509',
        borderWidth: '1px',
        borderColor: '#FED7AA',
        borderRadius: '16px',
        shadow: '0 6px 18px -6px rgba(194, 65, 12, 0.16)',
      },
      button: {
        variant: 'SOFT',
        backgroundColor: '#C2410C',
        textColor: '#FFFFFF',
        borderColor: '#C2410C',
        borderWidth: '1px',
        borderRadius: '12px',
        hoverBackgroundColor: '#9A3412',
        hoverTextColor: '#FFFFFF',
        hoverBorderColor: '#9A3412',
        hoverScale: 1.02,
      },
      avatar: { borderRadius: '16px', borderWidth: '2px', borderColor: '#EA580C' },
      animation: { enabled: true, type: 'FADE', durationMs: 260 },
      backgroundMedia: {
        type: 'GRADIENT',
        url: 'linear-gradient(155deg, #FFEDD5 0%, #FFF7ED 55%, #FEF3C7 100%)',
        opacity: 1,
        blur: 0,
      },
      customCssVariables: {},
    },
  },
  {
    id: 'glass-aurora',
    studioAlias: 'Glass Aurora',
    name: 'Glass Aurora',
    description: 'Profundidad oceánica teal con tarjetas translúcidas y botones cápsula',
    category: 'CREATOR',
    isPremium: true,
    active: true,
    version: 1,
    previewImageUrl: 'https://assets.symbiolink.io/templates/glass-aurora-preview.webp',
    tokens: {
      global: {
        fontFamily: 'Plus Jakarta Sans, sans-serif',
        backgroundColor: '#042F2E',
        textColor: '#ECFDF5',
        accentColor: '#2DD4BF',
      },
      card: {
        backgroundColor: '#0F3D3E',
        textColor: '#ECFDF5',
        borderWidth: '1px',
        borderColor: '#2DD4BF',
        borderRadius: '18px',
        shadow: '0 10px 24px -8px rgba(45, 212, 191, 0.25)',
      },
      button: {
        variant: 'GHOST',
        backgroundColor: '#115E59',
        textColor: '#F0FDFA',
        borderColor: '#5EEAD4',
        borderWidth: '1px',
        borderRadius: '9999px',
        hoverBackgroundColor: '#2DD4BF',
        hoverTextColor: '#042F2E',
        hoverBorderColor: '#2DD4BF',
        hoverScale: 1.04,
      },
      avatar: { borderRadius: '9999px', borderWidth: '3px', borderColor: '#2DD4BF' },
      animation: { enabled: true, type: 'SHIMMER', durationMs: 800 },
      backgroundMedia: {
        type: 'GRADIENT',
        url: 'linear-gradient(135deg, #042F2E 0%, #0F172A 55%, #164E63 100%)',
        opacity: 1,
        blur: 0,
      },
      customCssVariables: {},
    },
  },
  {
    id: 'studio-mono',
    studioAlias: 'Studio Mono',
    name: 'Studio Mono',
    description: 'Arquitectura monocromática brutalista con bordes marcados y alto rigor',
    category: 'PROFESSIONAL',
    isPremium: true,
    active: true,
    version: 1,
    previewImageUrl: 'https://assets.symbiolink.io/templates/studio-mono-preview.webp',
    tokens: {
      global: {
        fontFamily: 'Inter, sans-serif',
        backgroundColor: '#F4F4F5',
        textColor: '#09090B',
        accentColor: '#18181B',
      },
      card: {
        backgroundColor: '#FFFFFF',
        textColor: '#09090B',
        borderWidth: '2px',
        borderColor: '#18181B',
        borderRadius: '4px',
        shadow: '4px 4px 0 0 #18181B',
      },
      button: {
        variant: 'SOLID',
        backgroundColor: '#18181B',
        textColor: '#FAFAFA',
        borderColor: '#18181B',
        borderWidth: '2px',
        borderRadius: '4px',
        hoverBackgroundColor: '#3F3F46',
        hoverTextColor: '#FAFAFA',
        hoverBorderColor: '#3F3F46',
        hoverScale: 1.01,
      },
      avatar: { borderRadius: '8px', borderWidth: '2px', borderColor: '#18181B' },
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
      tokens.button.borderColor,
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
