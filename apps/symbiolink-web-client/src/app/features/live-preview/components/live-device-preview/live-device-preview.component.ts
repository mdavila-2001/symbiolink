import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { BioLinkNode, UserProfileSummary } from '../../../../core/models/bio-link.model';
import { publicProfileLabel } from '../../../../core/models/public-site.model';
import { ThemeTemplate } from '../../../../core/models/theme-template.model';
import { AvatarComponent } from '../../../../shared/components/atoms/avatar/avatar.component';
import { LinkButtonComponent } from '../../../../shared/components/atoms/link-button/link-button.component';
import { PanelComponent } from '../../../../shared/components/molecules/panel/panel.component';
import { PublicLinkRowComponent } from '../../../../shared/components/molecules/public-link-row/public-link-row.component';
import { toPreviewRows } from './preview-rows.model';

/**
 * Espejo móvil del perfil: Dumb, recibe las variables `--theme-*` ya resueltas. El marco es `inert`
 * y está oculto para tecnologías de apoyo; un resumen visualmente oculto describe su contenido.
 */
@Component({
  selector: 'app-live-device-preview',
  standalone: true,
  imports: [PanelComponent, LinkButtonComponent, AvatarComponent, PublicLinkRowComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'complementary',
    'aria-label': 'Previsualizador móvil en tiempo real',
    'data-ui': 'live-mobile-device-preview',
  },
  templateUrl: './live-device-preview.component.html',
  styleUrl: './live-device-preview.component.css',
})
export class LiveDevicePreviewComponent {
  readonly profile = input.required<UserProfileSummary>();
  readonly nodes = input.required<readonly BioLinkNode[]>();
  readonly theme = input.required<ThemeTemplate>();
  readonly themeVariables = input.required<Readonly<Record<string, string>>>();

  protected readonly activeCount = computed(
    () => this.nodes().filter((node) => node.isActive).length,
  );
  protected readonly rows = computed(() => toPreviewRows(this.nodes()));
  protected readonly publicLabel = computed(() => publicProfileLabel(this.profile().username));
}
