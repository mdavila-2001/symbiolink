import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-suspended-profile-notice',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="sl-public-hero sl-motion-item" role="alert">
      <h1 class="sl-public-h1">Este perfil digital ya no se encuentra disponible</h1>
      <p class="sl-public-bio">
        El perfil solicitado ({{ username() }}) ha sido desactivado de forma permanente conforme a las
        políticas de seguridad y moderación de SymbioLink. Esta ruta responde con estado HTTP 410 Gone
        y directiva de exclusión para buscadores.
      </p>
      <div style="display: flex; flex-wrap: wrap; gap: 12px; margin-top: 12px;">
        <a class="sl-public-link-cta" routerLink="/valeria.arch" style="text-decoration: none;">
          Ver perfil verificado de ejemplo
        </a>
        <a
          class="sl-public-link-row"
          routerLink="/auth"
          style="min-height: 40px; padding: 8px 16px;"
        >
          Reclamar mi propio identificador
        </a>
      </div>
    </section>
  `,
})
export class SuspendedProfileNoticeComponent {
  readonly username = input.required<string>();
}
