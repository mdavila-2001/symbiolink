import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InteractiveState } from '../../../shared/components/atoms/atoms.model';
import { BadgeComponent } from '../../../shared/components/atoms/badge/badge.component';
import { TextInputComponent } from '../../../shared/components/atoms/text-input/text-input.component';
import { FormActionsComponent } from '../../../shared/components/molecules/form-actions/form-actions.component';
import { CreateLinkCommand } from '../../../core/models/bio-link.model';

@Component({
  selector: 'app-link-create-form',
  standalone: true,
  imports: [FormsModule, BadgeComponent, FormActionsComponent, TextInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="sl-panel" (ngSubmit)="submitNewLink()" novalidate>
      <div class="sl-panel-header">
        <div>
          <h2 class="sl-panel-title">Añadir nuevo nodo al árbol de enlaces</h2>
          <p class="sl-panel-description">
            Cada enlace genera un identificador corto con redirección temporal HTTP 302.
          </p>
        </div>
        <app-badge [label]="quotaLabel()" />
      </div>

      <div class="link-create__grid">
        <app-text-input
          fieldId="new-link-title"
          label="Título del recurso"
          hint="Texto visible en la fila principal (máximo 80 caracteres)."
          [maxLength]="80"
          [required]="true"
          [(value)]="title"
        />
        <app-text-input
          fieldId="new-link-url"
          label="URL de destino verificada"
          hint="Debe iniciar con https:// para superar la validación anti-phishing."
          type="url"
          [required]="true"
          [(value)]="targetUrl"
        />
      </div>

      <app-text-input
        fieldId="new-link-subtitle"
        label="Descripción contextual"
        hint="Resumen de una línea que acompaña al título en tu fachada pública."
        [(value)]="subtitle"
      />

      <app-form-actions primaryLabel="Insertar enlace en el árbol" [primaryState]="primaryState()" />
    </form>
  `,
  styles: `
    .link-create__grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
    }
  `,
})
export class LinkCreateFormComponent {
  readonly remainingLinksQuota = input.required<number>();
  readonly linkCreated = output<CreateLinkCommand>();

  readonly title = signal<string>('Paper: Patrones de Idempotencia en Consumidores AMQP');
  readonly subtitle = signal<string>('Notas de arquitectura sobre deduplicación transaccional en PostgreSQL.');
  readonly targetUrl = signal<string>('https://symbiolink.io/articles/amqp-idempotency');

  readonly canCreate = computed<boolean>(
    () =>
      this.title().trim().length >= 3 &&
      this.targetUrl().trim().startsWith('https://'),
  );

  readonly quotaLabel = computed<string>(() => Disponibles: ${this.remainingLinksQuota()} enlaces);

  readonly primaryState = computed<InteractiveState>(() => (this.canCreate() ? 'idle' : 'disabled'));

  submitNewLink(): void {
    if (!this.canCreate()) {
      return;
    }
    this.linkCreated.emit({
      title: this.title().trim(),
      subtitle: this.subtitle().trim(),
      targetUrl: this.targetUrl().trim(),
    });
  }
}
