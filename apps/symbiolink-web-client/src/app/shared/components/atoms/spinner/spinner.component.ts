import { ChangeDetectionStrategy, Component, input } from '@angular/core';

const DOT_COUNT = 3;

export type SpinnerSize = 'xs' | 'sm';

@Component({
  selector: 'app-spinner',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './spinner.component.html',
  styleUrl: './spinner.component.css',
})
export class SpinnerComponent {
  readonly size = input<SpinnerSize>('sm');
  readonly label = input<string>('Cargando');

  protected readonly dots: readonly number[] = Array.from(
    { length: DOT_COUNT },
    (_, index) => index,
  );
}
