import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { validateHttpsSocialUrl, type SocialLinkDto } from '../../../../core/models/profile-api.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { SourceIconComponent } from '../../../../shared/components/atoms/source-icon/source-icon.component';

/** Fila individual de red social (Dumb OnPush) con edición inline preservando `item.id` (ADR-018). */
@Component({
  selector: 'app-social-link-row',
  standalone: true,
  imports: [SourceIconComponent, BadgeComponent, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './social-link-row.component.html',
  styleUrl: './social-link-row.component.css',
})
export class SocialLinkRowComponent {
  readonly item = input.required<SocialLinkDto>();
  readonly sourceName = input.required<string>();
  readonly iconKey = input.required<string>();
  readonly isFirst = input<boolean>(false);
  readonly isLast = input<boolean>(false);
  readonly clicks = input<number>(0);
  readonly sharePct = input<number>(0);
  readonly isTop = input<boolean>(false);

  readonly moveUpRequested = output<void>();
  readonly moveDownRequested = output<void>();
  readonly urlUpdated = output<string>();
  readonly removeRequested = output<void>();

  protected readonly editing = signal<boolean>(false);
  protected readonly draftUrl = signal<string>('');
  protected readonly editError = signal<string>('');

  protected startEdit(): void {
    this.draftUrl.set(this.item().url);
    this.editError.set('');
    this.editing.set(true);
  }

  protected cancelEdit(): void {
    this.editing.set(false);
    this.editError.set('');
  }

  protected onDraftInput(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.draftUrl.set(target.value);
    }
  }

  protected confirmEdit(event: Event): void {
    event.preventDefault();
    const error = validateHttpsSocialUrl(this.draftUrl());
    if (error !== null) {
      this.editError.set(error);
      return;
    }
    this.editError.set('');
    this.editing.set(false);
    this.urlUpdated.emit(this.draftUrl().trim());
  }
}
