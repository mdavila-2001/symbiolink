import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CreateLinkCommand } from '../../../core/models/bio-link.model';

@Component({
  selector: 'app-link-create-form',
  standalone: true,
  imports: [FormsModule],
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
        <span class="sl-chip sl-chip-neutral sl-tabular">
          Disponibles: {{ remainingLinksQuota() }} enlaces
        </span>
      </div>

      <div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px;">
        <div class="sl-field-group" style="margin-top: 0;">
          <label class="sl-field-label" for="new-link-title">Título del recurso</label>
          <input
            id="new-link-title"
            name="linkTitle"
            type="text"
            class="sl-input"
            [ngModel]="title()"
            (ngModelChange)="title.set($event)"
            aria-describedby="new-link-title-hint"
            required
          />
          <span id="new-link-title-hint" class="sl-field-hint">
            Texto visible en la fila principal (máximo 80 caracteres).
          </span>
        </div>

        <div class="sl-field-group" style="margin-top: 0;">
          <label class="sl-field-label" for="new-link-url">URL de destino verificada</label>
          <input
            id="new-link-url"
            name="linkUrl"
            type="url"
            class="sl-input"
            [ngModel]="targetUrl()"
            (ngModelChange)="targetUrl.set($event)"
            aria-describedby="new-link-url-hint"
            required
          />
          <span id="new-link-url-hint" class="sl-field-hint">
            Debe iniciar con https:// para superar la validación anti-phishing.
          </span>
        </div>
      </div>

      <div class="sl-field-group">
        <label class="sl-field-label" for="new-link-subtitle">Descripción contextual</label>
        <input
          id="new-link-subtitle"
          name="linkSubtitle"
          type="text"
          class="sl-input"
          [ngModel]="subtitle()"
          (ngModelChange)="subtitle.set($event)"
          aria-describedby="new-link-subtitle-hint"
        />
        <span id="new-link-subtitle-hint" class="sl-field-hint">
          Resumen de una línea que acompaña al título en tu fachada pública.
        </span>
      </div>

      <div style="margin-top: 16px; display: flex; justify-content: flex-end;">
        <button type="submit" class="sl-btn sl-btn-primary" [disabled]="!canCreate()">
          Insertar enlace en el árbol
        </button>
      </div>
    </form>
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
