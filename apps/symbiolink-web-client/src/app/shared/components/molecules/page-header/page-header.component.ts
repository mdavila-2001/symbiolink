import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Cabecera de página del estudio: el único `<h1>`, subtítulo opcional y acciones proyectadas. */
@Component({
  selector: 'app-page-header',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './page-header.component.html',
  styleUrl: './page-header.component.css',
})
export class PageHeaderComponent {
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
}
