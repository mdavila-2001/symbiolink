import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-skeleton-loader',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="sl-panel" role="status" [attr.aria-label]="ariaLabel()" aria-busy="true">
      <div class="sl-panel-header">
        <div>
          <h2 class="sl-panel-title">{{ ariaLabel() }}</h2>
          <p class="sl-panel-description">Sincronizando proyección de datos desde el servicio correspondiente.</p>
        </div>
        <span class="sl-chip sl-chip-neutral">Cargando</span>
      </div>
      <div style="display: flex; flex-direction: column; gap: 10px;">
        @for (rowIndex of rowIndexes(); track rowIndex) {
          <div
            style="
              height: 63px;
              border-radius: var(--sl-radius-sm);
              background-color: var(--sl-color-surface-muted);
              padding: 12px 16px;
              display: flex;
              flex-direction: column;
              justify-content: center;
              gap: 8px;
            "
          >
            <div style="width: 45%; height: 12px; border-radius: 4px; background-color: var(--sl-color-border);"></div>
            <div style="width: 72%; height: 10px; border-radius: 4px; background-color: var(--sl-color-border-subtle);"></div>
          </div>
        }
      </div>
    </section>
  `,
})
export class SkeletonLoaderComponent {
  readonly rows = input<number>(3);
  readonly ariaLabel = input<string>('Cargando vista del estudio');

  readonly rowIndexes = computed<readonly number[]>(() =>
    Array.from({ length: this.rows() }, (_, index) => index + 1),
  );
}
