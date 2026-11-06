import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { CreateLinkCommand } from '../../../../core/models/bio-link.model';
import { InteractiveState } from '../../../../shared/components/atoms/atoms.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { TextInputComponent } from '../../../../shared/components/atoms/text-input/text-input.component';
import { FormActionsComponent } from '../../../../shared/components/molecules/form-actions/form-actions.component';
import { PanelComponent } from '../../../../shared/components/molecules/panel/panel.component';

const TITLE_MAX_LENGTH = 80;
const TITLE_MIN_LENGTH = 3;
const SECURE_URL_PREFIX = 'https://';

@Component({
  selector: 'app-link-create-form',
  standalone: true,
  imports: [BadgeComponent, FormActionsComponent, PanelComponent, TextInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './link-create-form.component.html',
  styleUrl: './link-create-form.component.css',
})
export class LinkCreateFormComponent {
  readonly remainingLinksQuota = input.required<number>();
  readonly linkCreated = output<CreateLinkCommand>();

  protected readonly title = signal<string>('');
  protected readonly subtitle = signal<string>('');
  protected readonly targetUrl = signal<string>('');

  protected readonly titleMaxLength = TITLE_MAX_LENGTH;
  protected readonly titleHint = `Texto visible en la fila principal (máximo ${TITLE_MAX_LENGTH} caracteres).`;
  protected readonly urlHint = `Debe iniciar con ${SECURE_URL_PREFIX} para superar la validación anti-phishing.`;
  protected readonly quotaLabel = computed(() => `Disponibles: ${this.remainingLinksQuota()} enlaces`);

  private readonly canCreate = computed<boolean>(
    () =>
      this.remainingLinksQuota() > 0 &&
      this.title().trim().length >= TITLE_MIN_LENGTH &&
      this.targetUrl().trim().startsWith(SECURE_URL_PREFIX),
  );

  protected readonly primaryState = computed<InteractiveState>(() => (this.canCreate() ? 'idle' : 'disabled'));

  protected submitNewLink(event: Event): void {
    event.preventDefault();
    if (this.primaryState() !== 'idle') {
      return;
    }
    this.linkCreated.emit({
      title: this.title().trim(),
      subtitle: this.subtitle().trim(),
      targetUrl: this.targetUrl().trim(),
    });
  }
}
