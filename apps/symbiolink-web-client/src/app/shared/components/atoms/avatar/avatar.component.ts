import { ChangeDetectionStrategy, Component, input } from '@angular/core';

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
}
