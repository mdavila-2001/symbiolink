import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { PanelComponent } from '../../molecules/panel/panel.component';

@Component({
  selector: 'app-skeleton-loader',
  standalone: true,
  imports: [PanelComponent],
  host: {
    role: 'status',
    'aria-busy': 'true',
    '[attr.aria-label]': 'title()',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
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
