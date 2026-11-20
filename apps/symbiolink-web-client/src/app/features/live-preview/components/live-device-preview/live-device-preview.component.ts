import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { BioLinkNode, UserProfileSummary } from '../../../../core/models/bio-link.model';
import { toPublicBlockNode, type ContentBlockDto } from '../../../../core/models/blocks-api.model';
import { toSocialChannelItem, type SocialLinkDto } from '../../../../core/models/profile-api.model';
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
  readonly blocks = input<readonly ContentBlockDto[]>([]);
  readonly socialLinks = input<readonly SocialLinkDto[]>([]);
  readonly theme = input.required<ThemeTemplate>();
  readonly themeVariables = input.required<Readonly<Record<string, string>>>();

  protected readonly effectiveNodes = computed<readonly BioLinkNode[]>(() => {
    const customNodes = this.blocks()
      .filter((b) => b.active)
      .map((b) => toPublicBlockNode(b))
      .filter((node): node is BioLinkNode => node !== undefined);
    const combined = [...customNodes, ...this.nodes()];
    const socials = this.socialLinks();
    if (socials.length === 0) {
      return combined;
    }
    return [
      ...combined,
      {
        id: 'soc-live-preview',
        kind: 'SOCIAL_GROUP',
        title: 'Redes sociales',
        channels: socials.map(toSocialChannelItem),
        position: combined.length + 1,
        isActive: true,
      },
    ];
  });

  protected readonly activeCount = computed(
    () => this.effectiveNodes().filter((node) => node.isActive).length,
  );
  protected readonly rows = computed(() => toPreviewRows(this.effectiveNodes()));
  protected readonly publicLabel = computed(() => publicProfileLabel(this.profile().username));
}
