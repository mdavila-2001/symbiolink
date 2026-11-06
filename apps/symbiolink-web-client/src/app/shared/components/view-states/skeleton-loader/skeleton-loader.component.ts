import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-skeleton-loader',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './skeleton-loader.component.html',
  styleUrl: './skeleton-loader.component.css',
})
export class SkeletonLoaderComponent {
  readonly rows = input<number>(3);
  readonly ariaLabel = input<string>('Cargando vista del estudio');

  readonly rowIndexes = computed<readonly number[]>(() =>
    Array.from({ length: this.rows() }, (_, index) => index + 1),
  );
}
