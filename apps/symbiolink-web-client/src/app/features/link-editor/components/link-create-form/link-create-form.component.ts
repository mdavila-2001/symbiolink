import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { quotaLimitLabel } from '../../../../core/models/plan.model';
import { CreateLinkCommand } from '../../../../core/models/bio-link.model';
import { InteractiveState } from '../../../../shared/components/atoms/atoms.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { TextInputComponent } from '../../../../shared/components/atoms/text-input/text-input.component';
import { FormActionsComponent } from '../../../../shared/components/molecules/form-actions/form-actions.component';
import { PanelComponent } from '../../../../shared/components/molecules/panel/panel.component';

const MIN_TITLE_LENGTH = 3;
const REQUIRED_URL_PREFIX = 'https://';

/** Formulario para añadir un nodo al árbol de enlaces: Dumb, emite el comando de creación. */
@Component({
  selector: 'app-link-create-form',
  standalone: true,
  imports: [
    PanelComponent,
    BadgeComponent,
    TextInputComponent,
    FormActionsComponent,
    ButtonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './link-create-form.component.html',
  styleUrl: './link-create-form.component.css',
})
export class LinkCreateFormComponent {
  readonly remainingLinksQuota = input.required<number>();
  readonly linkCreated = output<CreateLinkCommand>();

  protected readonly remainingLabel = computed<string>(() => quotaLimitLabel(this.remainingLinksQuota()));

  protected readonly title = signal<string>('');
  protected readonly subtitle = signal<string>('');
  protected readonly targetUrl = signal<string>('');

  private readonly canCreate = computed<boolean>(
    () =>
      this.title().trim().length >= MIN_TITLE_LENGTH &&
      this.targetUrl().trim().startsWith(REQUIRED_URL_PREFIX),
  );

  protected readonly submitState = computed<InteractiveState>(() =>
    this.canCreate() ? 'idle' : 'disabled',
  );

  protected submitNewLink(event: Event): void {
    event.preventDefault();
    if (!this.canCreate()) {
      return;
    }
    this.linkCreated.emit({
      title: this.title().trim(),
      subtitle: this.subtitle().trim(),
      targetUrl: this.targetUrl().trim(),
    });
    this.title.set('');
    this.subtitle.set('');
    this.targetUrl.set('');
  }
}
