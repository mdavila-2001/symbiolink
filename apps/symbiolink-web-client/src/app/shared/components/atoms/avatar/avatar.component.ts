import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type AvatarSize = 'sm' | 'lg';

/** Retrato de perfil: toma forma y borde de los tokens `--theme-avatar-*` (por defecto, los del tema minimal). */
@Component({
  selector: 'app-avatar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './avatar.component.html',
  styleUrl: './avatar.component.css',
})
export class AvatarComponent {
  readonly src = input.required<string>();
  readonly alt = input.required<string>();
  readonly size = input<AvatarSize>('lg');
  readonly name = input<string>('');

  protected readonly hasImage = computed<boolean>(() => this.src().trim().length > 0);
  protected readonly initials = computed<string>(() => {
    const candidate = this.name().trim() || this.alt().trim();
    return candidate.length > 0 ? candidate[0].toUpperCase() : 'S';
  });
}
