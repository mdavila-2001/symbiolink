import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BioLinkNode, UserProfileSummary } from '../../../core/models/bio-link.model';
import { ThemeTemplate } from '../../../core/models/theme-template.model';
import { ThemeEngineService } from '../../../core/services/theme-engine.service';

@Component({
  selector: 'app-live-device-preview',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aside
      class="sl-panel"
      data-ui="live-mobile-device-preview"
      aria-label="Previsualizador móvil en tiempo real"
      style="position: sticky; top: 24px;"
    >
      <div class="sl-panel-header" style="margin-bottom: 12px;">
        <div>
          <h2 class="sl-panel-title">Espejo móvil en vivo</h2>
          <p class="sl-panel-description">
            Tema: {{ theme().name }} ({{ theme().studioAlias }})
          </p>
        </div>
        <a
          class="sl-btn sl-btn-secondary"
          style="min-height: 30px; padding: 4px 10px; font-size: 0.8125rem;"
          [routerLink]="['/', profile().username]"
        >
          Abrir ruta SSR
        </a>
      </div>

      <div
        data-ui="phone-viewport"
        [style]="cssVariablesStyle()"
        style="
          border-radius: 16px;
          border: 2px solid var(--sl-color-border);
          background-color: var(--theme-bg);
          color: var(--theme-ink);
          font-family: var(--theme-font);
          padding: 24px 18px;
          min-height: 540px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 20px;
        "
      >
        <div>
          <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 14px;">
            <img
              [src]="profile().avatarUrl"
              [alt]="'Retrato de ' + profile().displayName"
              width="52"
              height="52"
              style="
                width: 52px;
                height: 52px;
                object-fit: cover;
                border-radius: var(--theme-avatar-radius);
                border: 2px solid var(--theme-avatar-border);
              "
            />
            <div>
              <h3 style="font-size: 1.0625rem; font-weight: 700; color: var(--theme-ink);">
                {{ profile().displayName }}
              </h3>
              <p style="font-size: 0.8125rem; color: var(--theme-ink); opacity: 0.82;">
                symbiolink.io/{{ profile().username }}
              </p>
            </div>
          </div>

          <p style="font-size: 0.875rem; line-height: 1.45; color: var(--theme-ink); margin-bottom: 18px;">
            {{ profile().bio }}
          </p>

          <div style="display: flex; flex-direction: column; gap: 10px;">
            @for (node of activeNodes(); track node.id) {
              @if (node.kind === 'SECTION') {
                <h4
                  style="
                    font-size: 0.875rem;
                    font-weight: 600;
                    color: var(--theme-ink);
                    margin-top: 10px;
                  "
                >
                  {{ node.title }}
                </h4>
              } @else {
                <div
                  style="
                    padding: 12px 14px;
                    border-radius: var(--theme-card-radius);
                    background-color: var(--theme-card-bg);
                    color: var(--theme-card-ink);
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 10px;
                  "
                >
                  <span style="font-size: 0.8125rem; font-weight: 600;">{{ node.title }}</span>
                  <span
                    style="
                      padding: 4px 10px;
                      border-radius: var(--theme-btn-radius);
                      background-color: var(--theme-btn-bg);
                      color: var(--theme-btn-ink);
                      font-size: 0.75rem;
                      font-weight: 600;
                    "
                  >
                    Ir
                  </span>
                </div>
              }
            }
          </div>
        </div>

        <footer style="font-size: 0.75rem; color: var(--theme-ink); opacity: 0.78;">
          Sincronizado con {{ activeNodes().length }} nodos activos
        </footer>
      </div>
    </aside>
  `,
})
export class LiveDevicePreviewComponent {
  private readonly themeEngine = inject(ThemeEngineService);

  readonly profile = input.required<UserProfileSummary>();
  readonly nodes = input.required<readonly BioLinkNode[]>();
  readonly theme = input.required<ThemeTemplate>();

  readonly activeNodes = computed<readonly BioLinkNode[]>(() =>
    this.nodes().filter((item) => item.isActive),
  );

  readonly cssVariablesStyle = computed<Readonly<Record<string, string>>>(() =>
    this.themeEngine.toCssVariablesMap(this.theme().tokens),
  );
}
