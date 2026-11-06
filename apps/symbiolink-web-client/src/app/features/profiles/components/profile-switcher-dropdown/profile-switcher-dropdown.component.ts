import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import {
  AccountQuotaSummary,
  ProfileId,
  UserProfileSummary,
} from '../../../core/models/bio-link.model';

@Component({
  selector: 'app-profile-switcher-dropdown',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      style="
        background-color: var(--sl-color-surface);
        border-radius: var(--sl-radius-md);
        padding: 12px;
      "
    >
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
        <div>
          <p style="font-size: 0.875rem; font-weight: 600; color: var(--sl-color-ink);">
            {{ activeProfile().displayName }}
          </p>
          <p style="font-size: 0.8125rem; color: var(--sl-color-ink-secondary);">
            symbiolink.io/{{ activeProfile().username }}
          </p>
        </div>
        <span class="sl-chip sl-chip-success">Activo</span>
      </div>

      <div
        style="
          margin-top: 10px;
          padding: 8px 10px;
          border-radius: var(--sl-radius-sm);
          background-color: var(--sl-color-surface-subtle);
          display: flex;
          align-items: center;
          justify-content: space-between;
          font-size: 0.8125rem;
          color: var(--sl-color-ink-secondary);
        "
      >
        <span>Perfiles en cuenta</span>
        <strong class="sl-tabular" style="color: var(--sl-color-ink);">
          {{ quota().usedProfiles }} / {{ quota().maxProfiles }}
        </strong>
      </div>

      @if (profiles().length > 1) {
        <div style="margin-top: 10px;">
          <label class="sl-field-label" for="profile-select-control" style="font-size: 0.8125rem;">
            Cambiar perfil activo
          </label>
          <select
            id="profile-select-control"
            class="sl-input"
            style="min-height: 34px; margin-top: 4px;"
            [value]="activeProfile().id"
            (change)="onSelectChange($event)"
          >
            @for (item of profiles(); track item.id) {
              <option [value]="item.id">{{ item.displayName }} ({{ item.username }})</option>
            }
          </select>
        </div>
      }

      <button
        type="button"
        class="sl-btn sl-btn-secondary"
        style="width: 100%; margin-top: 10px; min-height: 34px;"
        (click)="requestNewProfile()"
      >
        Crear segundo perfil o marca
      </button>
    </section>
  `,
})
export class ProfileSwitcherDropdownComponent {
  readonly profiles = input.required<readonly UserProfileSummary[]>();
  readonly activeProfile = input.required<UserProfileSummary>();
  readonly quota = input.required<AccountQuotaSummary>();

  readonly profileSelected = output<ProfileId>();
  readonly createProfileRequested = output<void>();

  onSelectChange(event: Event): void {
    const target = event.target as HTMLSelectElement | null;
    if (target !== null && target.value) {
      this.profileSelected.emit(target.value);
    }
  }

  requestNewProfile(): void {
    this.createProfileRequested.emit();
  }
}
