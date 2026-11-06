import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { asMediaEmbed, asSocialGroup, asStandardLink, BioLinkNode } from '../../../../core/models/bio-link.model';
import { PublicLinkButtonComponent } from '../../../../shared/components/molecules/public-link-button/public-link-button.component';

const MEDIA_ACTION = 'Escuchar';
const SOCIAL_ACTION = 'Abrir';

/**
 * Resuelve un nodo del árbol de bloques (GoF Composite) a su vista pública. No emite eventos: las filas
 * son enlaces reales y el clic lo registra la redirección del servidor. `index` escalona la entrada.
 */
@Component({
  selector: 'app-composite-block-renderer',
  standalone: true,
  imports: [PublicLinkButtonComponent],
  host: {
    class: 'sl-motion-item',
    '[style.animation-delay]': 'staggerDelay()',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './composite-block-renderer.component.html',
  styleUrl: './composite-block-renderer.component.css',
})
export class CompositeBlockRendererComponent {
  readonly node = input.required<BioLinkNode>();
  readonly index = input<number>(0);

  protected readonly mediaAction = MEDIA_ACTION;
  protected readonly socialAction = SOCIAL_ACTION;

  protected readonly standardLink = computed(() => asStandardLink(this.node()));
  protected readonly mediaEmbed = computed(() => asMediaEmbed(this.node()));
  protected readonly socialGroup = computed(() => asSocialGroup(this.node()));
  protected readonly staggerDelay = computed(() => `calc(var(--sl-stagger-step) * ${this.index()})`);
}
