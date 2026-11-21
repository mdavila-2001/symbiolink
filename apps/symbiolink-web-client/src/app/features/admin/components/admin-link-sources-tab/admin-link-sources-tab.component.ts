import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import {
  LINK_SOURCE_CATEGORIES,
  LINK_SOURCE_CATEGORY_LABELS,
  type CreateLinkSourceRequest,
  type LinkSourceCategory,
  type LinkSourceDto,
  type UpdateLinkSourceRequest,
} from '../../../../core/models/profile-api.model';
import type { SelectOption } from '../../../../shared/components/atoms/atoms.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { SelectComponent } from '../../../../shared/components/atoms/select/select.component';
import { SourceIconComponent } from '../../../../shared/components/atoms/source-icon/source-icon.component';
import { TextInputComponent } from '../../../../shared/components/atoms/text-input/text-input.component';
import { EmptyStateCardComponent, SkeletonLoaderComponent } from '../../../../shared/components/view-states';

const CATEGORY_OPTIONS: readonly SelectOption[] = LINK_SOURCE_CATEGORIES.map((code) => ({
  value: code,
  label: LINK_SOURCE_CATEGORY_LABELS[code],
}));

const ICON_KEY_OPTIONS: readonly SelectOption[] = [
  { value: 'briefcase', label: 'briefcase (Portafolio / Maleta)' },
  { value: 'globe', label: 'globe (Sitio Web)' },
  { value: 'github', label: 'github' },
  { value: 'linkedin', label: 'linkedin' },
  { value: 'portfolio', label: 'portfolio (alias briefcase -> globe)' },
  { value: 'spotify', label: 'spotify' },
  { value: 'behance', label: 'behance' },
  { value: 'dribbble', label: 'dribbble' },
  { value: 'youtube', label: 'youtube' },
  { value: 'twitch', label: 'twitch' },
  { value: 'tiktok', label: 'tiktok' },
  { value: 'instagram', label: 'instagram' },
  { value: 'facebook', label: 'facebook' },
  { value: 'snapchat', label: 'snapchat' },
  { value: 'x', label: 'x' },
  { value: 'whatsapp', label: 'whatsapp' },
  { value: 'discord', label: 'discord' },
];

export interface AdminLinkSourceUpdateEvent {
  readonly id: string;
  readonly request: UpdateLinkSourceRequest;
}

@Component({
  selector: 'app-admin-link-sources-tab',
  standalone: true,
  imports: [
    BadgeComponent,
    ButtonComponent,
    SelectComponent,
    SourceIconComponent,
    TextInputComponent,
    SkeletonLoaderComponent,
    EmptyStateCardComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-link-sources-tab.component.html',
  styleUrl: './admin-link-sources-tab.component.css',
})
export class AdminLinkSourcesTabComponent {
  readonly sources = input.required<readonly LinkSourceDto[]>();
  readonly loading = input<boolean>(false);
  readonly actionInProgressId = input<string | null>(null);

  readonly createRequested = output<CreateLinkSourceRequest>();
  readonly updateRequested = output<AdminLinkSourceUpdateEvent>();
  readonly refreshRequested = output<void>();

  protected readonly categoryOptions = CATEGORY_OPTIONS;
  protected readonly iconKeyOptions = ICON_KEY_OPTIONS;

  protected readonly filterQuery = signal<string>('');
  protected readonly showCreateForm = signal<boolean>(false);
  protected readonly codeInput = signal<string>('');
  protected readonly nameInput = signal<string>('');
  protected readonly categoryInput = signal<string>('PORTFOLIO');
  protected readonly iconKeyInput = signal<string>('briefcase');
  protected readonly baseUrlInput = signal<string>('https://');
  protected readonly placeholderInput = signal<string>('https://ejemplo.com/perfil');
  protected readonly brandColorInput = signal<string>('#2563EB');
  protected readonly formError = signal<string | null>(null);

  protected readonly filteredSources = computed<readonly LinkSourceDto[]>(() => {
    const q = this.filterQuery().trim().toLowerCase();
    if (q.length === 0) {
      return this.sources();
    }
    return this.sources().filter(
      (src) =>
        src.name.toLowerCase().includes(q) ||
        src.code.toLowerCase().includes(q) ||
        src.category.toLowerCase().includes(q),
    );
  });

  protected toggleCreateForm(): void {
    this.showCreateForm.update((open) => !open);
    this.formError.set(null);
  }

  protected submitCreate(event: Event): void {
    event.preventDefault();
    const code = this.codeInput().trim().toLowerCase();
    const name = this.nameInput().trim();
    const baseUrl = this.baseUrlInput().trim();
    const urlPlaceholder = this.placeholderInput().trim();
    if (!/^[a-z0-9][a-z0-9_-]{0,63}$/.test(code) || name.length < 2) {
      this.formError.set('Indica un código slug válido (a-z0-9_-) y un nombre visible.');
      return;
    }
    if (!baseUrl.startsWith('https://') || urlPlaceholder.length === 0) {
      this.formError.set('El prefijo baseUrl debe iniciar con https:// y el placeholder es obligatorio.');
      return;
    }
    this.formError.set(null);
    this.createRequested.emit({
      code,
      name,
      category: this.categoryInput() as LinkSourceCategory,
      iconKey: this.iconKeyInput(),
      baseUrl,
      urlPlaceholder,
      brandColor: this.brandColorInput().trim() || null,
      sortOrder: (this.sources().length + 1) * 10,
    });
    this.codeInput.set('');
    this.nameInput.set('');
    this.showCreateForm.set(false);
  }

  protected toggleActive(source: LinkSourceDto): void {
    this.updateRequested.emit({
      id: source.id,
      request: { active: !source.active },
    });
  }
}
