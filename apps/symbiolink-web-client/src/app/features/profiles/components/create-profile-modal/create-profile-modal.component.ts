import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';

const MIN_DISPLAY_NAME_LENGTH = 2;
const USERNAME_PATTERN = /^[a-z0-9._-]{3,30}$/;

export interface CreateProfileSubmitEvent {
  readonly displayName: string;
  readonly username: string;
}

@Component({
  selector: 'app-create-profile-modal',
  standalone: true,
  imports: [ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './create-profile-modal.component.html',
  styleUrl: './create-profile-modal.component.css',
})
export class CreateProfileModalComponent {
  readonly isOpen = input<boolean>(false);
  readonly submitting = input<boolean>(false);
  readonly maxProfiles = input<number>(1);
  readonly usedProfiles = input<number>(1);
  readonly errorMessage = input<string | null>(null);

  readonly createSubmitted = output<CreateProfileSubmitEvent>();
  readonly closed = output<void>();

  protected readonly displayName = signal<string>('');
  protected readonly username = signal<string>('');
  protected readonly validationError = signal<string | null>(null);

  protected readonly canSubmit = computed<boolean>(
    () =>
      !this.submitting() &&
      this.displayName().trim().length >= MIN_DISPLAY_NAME_LENGTH &&
      USERNAME_PATTERN.test(this.username().trim().toLowerCase()),
  );

  protected onDisplayNameInput(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.displayName.set(target.value);
      this.validationError.set(null);
    }
  }

  protected onUsernameInput(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.username.set(target.value);
      this.validationError.set(null);
    }
  }

  protected submit(event: Event): void {
    event.preventDefault();
    const displayName = this.displayName().trim();
    const username = this.username().trim().toLowerCase();
    if (displayName.length < MIN_DISPLAY_NAME_LENGTH) {
      this.validationError.set('El nombre visible debe tener al menos 2 caracteres.');
      return;
    }
    if (!USERNAME_PATTERN.test(username)) {
      this.validationError.set(
        'El username debe tener entre 3 y 30 caracteres (minúsculas, números, ., _ o -).',
      );
      return;
    }
    this.createSubmitted.emit({ displayName, username });
  }

  protected handleClose(): void {
    if (!this.submitting()) {
      this.displayName.set('');
      this.username.set('');
      this.validationError.set(null);
      this.closed.emit();
    }
  }
}
