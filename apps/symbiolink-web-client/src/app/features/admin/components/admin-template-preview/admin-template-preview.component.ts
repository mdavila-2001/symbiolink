import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import type { UserProfileSummary } from '../../../../core/models/bio-link.model';
import { DEFAULT_TEMPLATE_ID, type TemplateTokens } from '../../../../core/models/theme-template.model';
import { ThemeEngineService } from '../../../../core/services/theme-engine.service';
import { PublicLinkRowComponent } from '../../../../shared/components/molecules/public-link-row/public-link-row.component';
import { PublicProfileHeaderComponent } from '../../../public-profile/components/public-profile-header/public-profile-header.component';

export type PreviewViewportMode = 'mobile' | 'desktop';

const SAMPLE_PROFILE: UserProfileSummary = {
  id: 'preview-profile',
  accountId: 'preview-account',
  username: 'valeria.arch',
  displayName: 'Valeria Montes',
  roleTitle: 'Arquitectura y Producto',
  bio: 'Previsualización interactiva en vivo de tipografía, tarjetas y botones.',
  avatarUrl: '',
  locationLabel: '',
  status: 'ACTIVE',
  activeTemplateId: DEFAULT_TEMPLATE_ID,
  hideBranding: false,
  totalViews: 0,
  totalClicks: 0,
};

/**
 * Vista previa en vivo para el estudio administrativo de plantillas.
 * Proyecta los tokens del borrador sobre los componentes reales de la Zona A.
 */
@Component({
  selector: 'app-admin-template-preview',
  standalone: true,
  imports: [PublicProfileHeaderComponent, PublicLinkRowComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-template-preview.component.html',
  styleUrl: './admin-template-preview.component.css',
})
export class AdminTemplatePreviewComponent {
  private readonly themeEngine = inject(ThemeEngineService);

  readonly tokens = input.required<TemplateTokens>();
  readonly themeName = input<string>('Vista previa');
  readonly categoryLabel = input<string>('MINIMAL');

  protected readonly viewport = signal<PreviewViewportMode>('mobile');
  protected readonly sampleProfile = SAMPLE_PROFILE;

  protected readonly themeVariables = computed<Readonly<Record<string, string>>>(() =>
    this.themeEngine.toCssVariablesMap(this.tokens()),
  );

  protected setViewport(mode: PreviewViewportMode): void {
    this.viewport.set(mode);
  }
}
