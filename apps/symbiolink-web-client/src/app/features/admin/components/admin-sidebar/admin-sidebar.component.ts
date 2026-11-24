import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { TabItem } from '../../../../shared/components/atoms/atoms.model';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { BrandComponent } from '../../../../shared/components/molecules/brand/brand.component';

/** Barra lateral Obsidian compartida para la consola administrativa ROLE_ADMIN. */
@Component({
  selector: 'app-admin-sidebar',
  standalone: true,
  imports: [BrandComponent, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-sidebar.component.html',
  styleUrl: './admin-sidebar.component.css',
})
export class AdminSidebarComponent {
  readonly tabs = input.required<readonly TabItem[]>();
  readonly activeTab = input.required<string>();
  readonly adminEmail = input<string | null | undefined>(null);

  readonly tabSelected = output<string>();
  readonly backToDashboardRequested = output<void>();
  readonly logoutRequested = output<void>();
}
