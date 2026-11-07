import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UserProfileSummary } from '../../../core/models/bio-link.model';
import { TemplateId, ThemeTemplate } from '../../../core/models/theme-template.model';

@Component({
  selector: 'app-public-profile-header',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="sl-public-hero sl-motion-item">
      <div style="display: flex; align-items: center; justify-content: space-between; width: 100%; gap: 16px;">
        <img
          class="sl-public-avatar"
          [src]="profile().avatarUrl"
          [alt]="'Fotografía de ' + profile().displayName"
          width="88"
          height="88"
        />
        <a
          class="sl-public-link-cta"
          routerLink="/dashboard"
          style="text-decoration: none;"
        >
          Abrir en estudio
        </a>
      </div>

      <h1 class="sl-public-h1">{{ profile().displayName }}</h1>

      <p class="sl-public-bio">
        {{ profile().roleTitle }}. {{ profile().bio }}
      </p>

      <div
        style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 4px;"
        role="group"
        aria-label="Probar los 4 temas fundacionales en vivo"
      >
        @for (theme of availableThemes(); track theme.id) {
          <button
            type="button"
            style="
              min-height: 36px;
              padding: 6px 12px;
              border-radius: var(--theme-btn-radius);
              border: 0;
              font-size: 0.875rem;
              font-weight: 600;
              cursor: pointer;
            "
            [style.background-color]="
              activeThemeId() === theme.id ? 'var(--theme-btn-bg)' : 'var(--theme-card-bg)'
            "
            [style.color]="
              activeThemeId() === theme.id ? 'var(--theme-btn-ink)' : 'var(--theme-card-ink)'
            "
            [attr.aria-pressed]="activeThemeId() === theme.id"
            (click)="selectTheme(theme.id)"
          >
            Tema {{ theme.name }}
          </button>
        }
      </div>
    </header>
  `,
})
export class PublicProfileHeaderComponent {
  readonly profile = input.required<UserProfileSummary>();
  readonly availableThemes = input.required<readonly ThemeTemplate[]>();
  readonly activeThemeId = input.required<TemplateId>();

  readonly themeChangeRequested = output<TemplateId>();

  selectTheme(templateId: TemplateId): void {
    this.themeChangeRequested.emit(templateId);
  }
}
