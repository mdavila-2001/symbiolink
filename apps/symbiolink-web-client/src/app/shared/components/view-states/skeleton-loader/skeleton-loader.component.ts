import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { BadgeComponent } from '../../atoms/badge/badge.component';
import { PanelComponent } from '../../molecules/panel/panel.component';

/** Marcador de carga: panel con filas grises; el host anuncia un `status` ocupado a las tecnologías de apoyo. */
@Component({
  selector: 'app-skeleton-loader',
  standalone: true,
  imports: [PanelComponent, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'status',
    'aria-busy': 'true',
    '[attr.aria-label]': 'title()',
  },
  templateUrl: './skeleton-loader.component.html',
  styleUrl: './skeleton-loader.component.css',
})
export class SkeletonLoaderComponent {
  readonly rows = input<number>(3);
  readonly title = input<string>('Cargando vista del estudio');

  protected readonly rowIndexes = computed<readonly number[]>(() =>
    Array.from({ length: this.rows() }, (_, index) => index + 1),
  );
}
