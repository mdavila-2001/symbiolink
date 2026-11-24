import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Marca cuadrada con la inicial y el nombre; el nombre es un enlace solo si hay `homeLink`. */
@Component({
  selector: 'app-brand',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './brand.component.html',
  styleUrl: './brand.component.css',
})
export class BrandComponent {
  readonly name = input<string>('SymbioLink');
  readonly homeLink = input<string>('');
  readonly showLogo = input<boolean>(false);

  protected readonly initial = computed(() => this.name().charAt(0));
}
