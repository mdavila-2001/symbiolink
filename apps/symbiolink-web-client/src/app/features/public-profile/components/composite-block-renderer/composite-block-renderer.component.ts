import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import {
  asContactBlock,
  asDividerBlock,
  asMediaEmbed,
  asSectionDivider,
  asSocialGroup,
  asStandardLink,
  BioLinkNode,
} from '../../../../core/models/bio-link.model';
import { PublicLinkRowComponent } from '../../../../shared/components/molecules/public-link-row/public-link-row.component';

const MEDIA_ACTION_LABEL = 'Escuchar';
const CHANNEL_ACTION_LABEL = 'Abrir';

/**
 * Renderiza un nodo del árbol en la fachada pública (Zona A). Dumb y sin salidas: todas las filas son
 * enlaces reales; el conteo de clics lo hará la redirección 302 del servidor.
 * `index` escalona la animación de entrada mediante `--sl-stagger-index`.
 */
@Component({
  selector: 'app-composite-block-renderer',
  standalone: true,
  imports: [PublicLinkRowComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'sl-motion-item',
    '[style.--sl-stagger-index]': 'index()',
  },
  templateUrl: './composite-block-renderer.component.html',
  styleUrl: './composite-block-renderer.component.css',
})
export class CompositeBlockRendererComponent {
  readonly node = input.required<BioLinkNode>();
  readonly index = input<number>(0);
  readonly featured = input<boolean>(false);

  protected readonly sectionDivider = computed(() => asSectionDivider(this.node()));
  protected readonly standardLink = computed(() => asStandardLink(this.node()));
  protected readonly mediaEmbed = computed(() => asMediaEmbed(this.node()));
  protected readonly contactBlock = computed(() => asContactBlock(this.node()));
  protected readonly dividerBlock = computed(() => asDividerBlock(this.node()));
  protected readonly socialGroup = computed(() => asSocialGroup(this.node()));

  protected readonly mediaActionLabel = MEDIA_ACTION_LABEL;
  protected readonly channelActionLabel = CHANNEL_ACTION_LABEL;
}
