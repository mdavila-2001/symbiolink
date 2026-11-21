import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { PlanCode } from '../../../../core/models/view-state.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { SwitchComponent } from '../../../../shared/components/atoms/switch/switch.component';

/** Tarjeta de control de marca de agua SymbioLink dentro del catálogo de temas (D2-v3). */
@Component({
  selector: 'app-branding-control-card',
  standalone: true,
  imports: [BadgeComponent, ButtonComponent, SwitchComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './branding-control-card.component.html',
  styleUrl: './branding-control-card.component.css',
})
export class BrandingControlCardComponent {
  readonly hideBranding = input.required<boolean>();
  readonly currentPlan = input.required<PlanCode>();
  readonly fieldId = input<string>('themes-hide-branding');

  readonly brandingToggleRequested = output<boolean>();
  readonly upgradeRequested = output<void>();

  protected readonly isBasicPlan = computed(() => this.currentPlan() === 'BASICO');

  protected handleToggle(): void {
    this.brandingToggleRequested.emit(!this.hideBranding());
  }
}
