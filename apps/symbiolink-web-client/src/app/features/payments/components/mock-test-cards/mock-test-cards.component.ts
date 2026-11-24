import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { SimulatedTestCardPreset } from '../../../../core/models/payment-api.model';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';

/** Selector de tarjetas simuladas de prueba (Dumb OnPush) separado para cumplir el presupuesto CSS. */
@Component({
  selector: 'app-mock-test-cards',
  standalone: true,
  imports: [ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mock-test-cards.component.html',
  styleUrl: './mock-test-cards.component.css',
})
export class MockTestCardsComponent {
  readonly cards = input.required<readonly SimulatedTestCardPreset[]>();

  readonly presetSelected = output<SimulatedTestCardPreset>();
  readonly clearRequested = output<void>();
}
