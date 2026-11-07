import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  AccountQuotaSummary,
  ProfileId,
  UserProfileSummary,
} from '../../../core/models/bio-link.model';
import { ViewState } from '../../../core/models/view-state.model';
import { ProfileSwitcherDropdownComponent } from '../../profiles/components/profile-switcher-dropdown/profile-switcher-dropdown.component';

export type StudioSectionTab = 'LINKS' | 'THEMES' | 'PROFILES';

@Component({
  selector: 'app-dashboard-navbar',
  standalone: true,
  imports: [RouterLink, ProfileSwitcherDropdownComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aside class="sl-studio-sidebar" aria-label="Navegación principal del estudio">
      <div>
        <div class="sl-brand-row">
          <span class="sl-brand-mark" aria-hidden="true">S</span>
          <a class="sl-brand-name" routerLink="/dashboard">SymbioLink Studio</a>
        </div>

        <app-profile-switcher-dropdown
          [profiles]="profiles()"
          [activeProfile]="activeProfile()"
          [quota]="quota()"
          (profileSelected)="profileSelected.emit($event)"
          (createProfileRequested)="createProfileRequested.emit()"
        />

        <nav aria-label="Secciones del estudio">
          <ul class="sl-nav-list">
            <li>
              <button
                type="button"
                class="sl-nav-btn"
                [attr.aria-current]="activeTab() === 'LINKS' ? 'page' : null"
                (click)="selectTab('LINKS')"
              >
                <span>Árbol de enlaces</span>
                <span class="sl-tabular">{{ quota().usedActiveLinks }}/{{ quota().maxActiveLinks }}</span>
              </button>
            </li>
            <li>
              <button
                type="button"
                class="sl-nav-btn"
                [attr.aria-current]="activeTab() === 'THEMES' ? 'page' : null"
                (click)="selectTab('THEMES')"
              >
                <span>Catálogo de temas</span>
                <span>4</span>
              </button>
            </li>
            <li>
              <button
                type="button"
                class="sl-nav-btn"
                [attr.aria-current]="activeTab() === 'PROFILES' ? 'page' : null"
                (click)="selectTab('PROFILES')"
              >
                <span>Derechos y perfiles</span>
                <span>{{ quota().planCode }}</span>
              </button>
            </li>
          </ul>
        </nav>

        <div style="margin-top: 24px; padding: 12px; border-radius: var(--sl-radius-sm); background-color: var(--sl-color-surface);">
          <p style="font-size: 0.8125rem; font-weight: 600; color: var(--sl-color-ink-secondary); margin-bottom: 8px;">
            Inspector de 5 estados
          </p>
          <div style="display: flex; flex-wrap: wrap; gap: 6px;">
            @for (st of availableStates; track st) {
              <button
                type="button"
                class="sl-btn sl-btn-secondary"
                style="min-height: 28px; padding: 2px 8px; font-size: 0.75rem;"
                [style.background-color]="
                  currentViewState() === st ? 'var(--sl-color-primary-subtle)' : 'var(--sl-color-surface-muted)'
                "
                (click)="selectViewState(st)"
              >
                {{ st }}
              </button>
            }
          </div>
        </div>
      </div>

      <div style="margin-top: 24px; display: flex; flex-direction: column; gap: 8px;">
        <a
          class="sl-btn sl-btn-secondary"
          [routerLink]="['/', activeProfile().username]"
          style="width: 100%;"
        >
          Ver fachada SSR pública
        </a>
        <a class="sl-btn sl-btn-secondary" routerLink="/auth" style="width: 100%;">
          Cambiar cuenta (Onboarding)
        </a>
      </div>
    </aside>
  `,
})
export class DashboardNavbarComponent {
  readonly profiles = input.required<readonly UserProfileSummary[]>();
  readonly activeProfile = input.required<UserProfileSummary>();
  readonly quota = input.required<AccountQuotaSummary>();
  readonly activeTab = input.required<StudioSectionTab>();
  readonly currentViewState = input.required<ViewState>();

  readonly tabSelected = output<StudioSectionTab>();
  readonly profileSelected = output<ProfileId>();
  readonly createProfileRequested = output<void>();
  readonly viewStateSelected = output<ViewState>();

  readonly availableStates: readonly ViewState[] = [
    'LOADED',
    'LOADING',
    'EMPTY',
    'QUOTA_LOCKED_403',
    'ERROR',
  ];

  selectTab(tab: StudioSectionTab): void {
    this.tabSelected.emit(tab);
  }

  selectViewState(nextState: ViewState): void {
    this.viewStateSelected.emit(nextState);
  }
}
