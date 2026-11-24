import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import type { UserProfileSummary } from '../../../../core/models/bio-link.model';
import { AvatarComponent } from '../../../../shared/components/atoms/avatar/avatar.component';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { FileInputComponent } from '../../../../shared/components/atoms/file-input/file-input.component';
import { TextInputComponent } from '../../../../shared/components/atoms/text-input/text-input.component';
import { TextareaComponent } from '../../../../shared/components/atoms/textarea/textarea.component';
import { FormActionsComponent } from '../../../../shared/components/molecules/form-actions/form-actions.component';
import { PanelComponent } from '../../../../shared/components/molecules/panel/panel.component';

const MAX_DISPLAY_NAME_LENGTH = 80;
const MAX_BIO_LENGTH = 300;
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp';

export interface ProfileDetailsUpdateEvent {
  readonly displayName: string;
  readonly bio: string;
}

@Component({
  selector: 'app-profile-details-form',
  standalone: true,
  imports: [
    PanelComponent,
    AvatarComponent,
    BadgeComponent,
    TextInputComponent,
    TextareaComponent,
    FileInputComponent,
    FormActionsComponent,
    ButtonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './profile-details-form.component.html',
  styleUrl: './profile-details-form.component.css',
})
export class ProfileDetailsFormComponent {
  readonly profile = input.required<UserProfileSummary>();
  readonly savingDetails = input<boolean>(false);
  readonly uploadingAvatar = input<boolean>(false);
  readonly avatarNotice = input<string | null>(null);
  readonly saveNotice = input<string | null>(null);

  readonly detailsSaved = output<ProfileDetailsUpdateEvent>();
  readonly avatarFileSelected = output<File>();
  readonly avatarRemoved = output<void>();

  protected readonly displayName = signal<string>('');
  protected readonly bio = signal<string>('');
  protected readonly validationError = signal<string>('');
  protected readonly avatarAccept = ALLOWED_IMAGE_ACCEPT;
  protected readonly maxAvatarBytes = MAX_AVATAR_BYTES;
  protected readonly maxBioLength = MAX_BIO_LENGTH;
  protected readonly maxDisplayNameLength = MAX_DISPLAY_NAME_LENGTH;

  protected readonly bioCounter = computed<string>(() => `${this.bio().length}/${MAX_BIO_LENGTH}`);
  protected readonly isDirty = computed<boolean>(
    () =>
      this.displayName() !== this.profile().displayName || this.bio() !== this.profile().bio,
  );

  constructor() {
    effect(() => {
      const current = this.profile();
      this.displayName.set(current.displayName);
      this.bio.set(current.bio);
      this.validationError.set('');
    });
  }

  protected discardChanges(): void {
    const current = this.profile();
    this.displayName.set(current.displayName);
    this.bio.set(current.bio);
    this.validationError.set('');
  }

  protected submitDetails(event: Event): void {
    event.preventDefault();
    const trimmedName = this.displayName().trim();
    if (trimmedName.length === 0) {
      this.validationError.set('El nombre público del perfil es obligatorio.');
      return;
    }
    this.validationError.set('');
    this.detailsSaved.emit({
      displayName: trimmedName,
      bio: this.bio().trim().slice(0, MAX_BIO_LENGTH),
    });
  }

  protected onFileSelected(file: File): void {
    this.avatarFileSelected.emit(file);
  }
}
