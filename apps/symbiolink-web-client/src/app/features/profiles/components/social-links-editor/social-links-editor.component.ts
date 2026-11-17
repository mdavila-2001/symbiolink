import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import {
  ALLOWED_SOCIAL_PLATFORMS,
  isSocialPlatformCode,
  MAX_SOCIAL_LINKS,
  SOCIAL_PLATFORM_LABELS,
  validateHttpsSocialUrl,
  type SocialLinkDto,
  type SocialPlatformCode,
} from '../../../../core/models/profile-api.model';
import type { SelectOption } from '../../../../shared/components/atoms/atoms.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { SelectComponent } from '../../../../shared/components/atoms/select/select.component';
import { TextInputComponent } from '../../../../shared/components/atoms/text-input/text-input.component';
import { PanelComponent } from '../../../../shared/components/molecules/panel/panel.component';

const PLATFORM_OPTIONS: readonly SelectOption[] = ALLOWED_SOCIAL_PLATFORMS.map((code) => ({
  value: code,
  label: SOCIAL_PLATFORM_LABELS[code],
}));

@Component({
  selector: 'app-social-links-editor',
  standalone: true,
  imports: [PanelComponent, BadgeComponent, SelectComponent, TextInputComponent, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './social-links-editor.component.html',
  styleUrl: './social-links-editor.component.css',
})
export class SocialLinksEditorComponent {
  readonly socialLinks = input<readonly SocialLinkDto[]>([]);
  readonly saving = input<boolean>(false);

  readonly socialLinksSaved = output<readonly SocialLinkDto[]>();

  protected readonly platformOptions = PLATFORM_OPTIONS;
  protected readonly draftLinks = signal<readonly SocialLinkDto[]>([]);
  protected readonly selectedPlatform = signal<string>('github');
  protected readonly urlInput = signal<string>('');
  protected readonly formError = signal<string>('');

  protected readonly countBadge = computed<string>(
    () => `${this.draftLinks().length}/${MAX_SOCIAL_LINKS}`,
  );
  protected readonly atMaxCapacity = computed<boolean>(
    () => this.draftLinks().length >= MAX_SOCIAL_LINKS,
  );

  constructor() {
    effect(() => {
      this.draftLinks.set([...this.socialLinks()]);
      this.formError.set('');
    });
  }

  protected platformLabel(code: SocialPlatformCode): string {
    return SOCIAL_PLATFORM_LABELS[code] ?? code;
  }

  protected addSocialLink(): void {
    if (this.atMaxCapacity()) {
      this.formError.set(`Solo puedes configurar hasta ${MAX_SOCIAL_LINKS} redes sociales.`);
      return;
    }
    const platform = this.selectedPlatform().trim().toLowerCase();
    if (!isSocialPlatformCode(platform)) {
      this.formError.set('Selecciona una plataforma social permitida.');
      return;
    }
    const urlError = validateHttpsSocialUrl(this.urlInput());
    if (urlError !== null) {
      this.formError.set(urlError);
      return;
    }
    this.formError.set('');
    this.draftLinks.update((list) => [...list, { platform, url: this.urlInput().trim() }]);
    this.urlInput.set('');
  }

  protected moveUp(index: number): void {
    this.swapItems(index, index - 1);
  }

  protected moveDown(index: number): void {
    this.swapItems(index, index + 1);
  }

  protected removeAt(index: number): void {
    this.draftLinks.update((list) => list.filter((_, idx) => idx !== index));
    this.formError.set('');
  }

  protected saveChanges(): void {
    this.socialLinksSaved.emit([...this.draftLinks()]);
  }

  private swapItems(fromIndex: number, toIndex: number): void {
    const current = [...this.draftLinks()];
    if (fromIndex < 0 || toIndex < 0 || fromIndex >= current.length || toIndex >= current.length) {
      return;
    }
    const temp = current[fromIndex];
    current[fromIndex] = current[toIndex];
    current[toIndex] = temp;
    this.draftLinks.set(current);
  }
}
