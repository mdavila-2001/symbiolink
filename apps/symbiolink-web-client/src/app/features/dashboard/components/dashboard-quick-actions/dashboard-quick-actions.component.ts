import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { StudioSectionTab } from '../../../../core/models/studio.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { PanelComponent } from '../../../../shared/components/molecules/panel/panel.component';

interface QuickActionCard {
  readonly tab: StudioSectionTab;
  readonly title: string;
  readonly subtitle: string;
}

const QUICK_ACTIONS: readonly QuickActionCard[] = [
  { tab: 'LINKS', title: 'Árbol de enlaces', subtitle: 'Crear, ordenar y programar enlaces' },
  { tab: 'BLOCKS', title: 'Bloques de contenido', subtitle: 'Encabezados, imágenes WebP y contacto' },
  { tab: 'THEMES', title: 'Catálogo de temas', subtitle: 'Estilos visuales y marca de agua' },
  { tab: 'PROFILE', title: 'Perfil y redes', subtitle: 'Avatar, biografía y canales sociales' },
];

/** Rejilla 2x2 de accesos rápidos del Dashboard privado (C-v3). */
@Component({
  selector: 'app-dashboard-quick-actions',
  standalone: true,
  imports: [BadgeComponent, PanelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard-quick-actions.component.html',
  styleUrl: './dashboard-quick-actions.component.css',
})
export class DashboardQuickActionsComponent {
  readonly linksCount = input.required<number>();
  readonly blocksCount = input.required<number>();
  readonly themesCount = input.required<number>();
  readonly socialLinksCount = input.required<number>();

  readonly tabSelected = output<StudioSectionTab>();

  protected readonly actions = QUICK_ACTIONS;

  protected badgeFor(tab: StudioSectionTab): string {
    switch (tab) {
      case 'LINKS':
        return `${this.linksCount()} enlaces`;
      case 'BLOCKS':
        return `${this.blocksCount()} bloques`;
      case 'THEMES':
        return `${this.themesCount()} temas`;
      case 'DESIGN':
        return 'Personalizar';
      case 'PROFILE':
        return `${this.socialLinksCount()} redes`;
    }
  }
}
