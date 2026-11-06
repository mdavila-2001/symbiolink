import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import {
  asMediaEmbed,
  asSocialGroup,
  asStandardLink,
  BioLinkNode,
  UserProfileSummary,
} from '../../../../core/models/bio-link.model';
import { publicProfileLabel } from '../../../../core/models/public-site.model';
import { ThemeTemplate } from '../../../../core/models/theme-template.model';
import { AvatarComponent } from '../../../../shared/components/atoms/avatar/avatar.component';
import { LinkButtonComponent } from '../../../../shared/components/atoms/link-button/link-button.component';
import { PanelComponent } from '../../../../shared/components/molecules/panel/panel.component';
import { PublicLinkButtonComponent } from '../../../../shared/components/molecules/public-link-button/public-link-button.component';

export type PreviewRow =
  | { readonly kind: 'heading'; readonly title: string }
  | { readonly kind: 'link'; readonly href: string; readonly title: string; readonly actionLabel: string };

const MEDIA_ACTION = 'Escuchar';
const SOCIAL_ACTION = 'Abrir';

function rowsFor(node: BioLinkNode): readonly PreviewRow[] {
  const link = asStandardLink(node);
  if (link !== undefined) {
    return [{ kind: 'link', href: link.redirectSlug, title: link.title, actionLabel: link.actionLabel }];
  }
  const media = asMediaEmbed(node);
  if (media !== undefined) {
    return [{ kind: 'link', href: media.redirectSlug, title: media.title, actionLabel: MEDIA_ACTION }];
  }
  const social = asSocialGroup(node);
  if (social !== undefined) {
    return social.channels.map((channel) => ({
      kind: 'link' as const,
      href: channel.redirectSlug,
      title: channel.platformName.trim(),
      actionLabel: SOCIAL_ACTION,
    }));
  }
  return [{ kind: 'heading', title: node.title }];
}

/** Filas del espejo móvil: solo los nodos activos; un grupo social aporta una fila por canal. */
export function toPreviewRows(nodes: readonly BioLinkNode[]): readonly PreviewRow[] {
  return nodes.filter((node) => node.isActive).flatMap(rowsFor);
}

/** Espejo solo visual de la fachada: las filas tienen `href` real, así que el visor es `inert` y no navega. */
@Component({
  selector: 'app-live-device-preview',
  standalone: true,
  imports: [AvatarComponent, LinkButtonComponent, PanelComponent, PublicLinkButtonComponent],
  host: {
    role: 'complementary',
    'aria-label': 'Previsualizador móvil en tiempo real',
    'data-ui': 'live-mobile-device-preview',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './live-device-preview.component.html',
  styleUrl: './live-device-preview.component.css',
})
export class LiveDevicePreviewComponent {
  readonly profile = input.required<UserProfileSummary>();
  readonly nodes = input.required<readonly BioLinkNode[]>();
  readonly theme = input.required<ThemeTemplate>();
  /** Variables `--theme-*` ya proyectadas por quien conoce el motor de temas (el contenedor). */
  readonly themeVariables = input.required<Readonly<Record<string, string>>>();

  protected readonly rows = computed(() => toPreviewRows(this.nodes()));
  protected readonly activeCount = computed(() => this.nodes().filter((node) => node.isActive).length);
  protected readonly themeDescription = computed(() => `Tema: ${this.theme().name} (${this.theme().studioAlias})`);
  protected readonly publicAddress = computed(() => publicProfileLabel(this.profile().username));
  protected readonly profileRoute = computed(() => ['/', this.profile().username]);
}
