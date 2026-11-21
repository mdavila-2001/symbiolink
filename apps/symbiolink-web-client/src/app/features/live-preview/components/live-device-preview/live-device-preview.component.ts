import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { BioLinkNode, UserProfileSummary } from '../../../../core/models/bio-link.model';
import { toPublicBlockNode, type ContentBlockDto } from '../../../../core/models/blocks-api.model';
import { toSocialChannelItem, type SocialLinkDto } from '../../../../core/models/profile-api.model';
import { publicProfileLabel } from '../../../../core/models/public-site.model';
import { ThemeTemplate } from '../../../../core/models/theme-template.model';
import { AvatarComponent } from '../../../../shared/components/atoms/avatar/avatar.component';
import { LinkButtonComponent } from '../../../../shared/components/atoms/link-button/link-button.component';
import { PanelComponent } from '../../../../shared/components/molecules/panel/panel.component';
import { PublicLinkRowComponent } from '../../../../shared/components/molecules/public-link-row/public-link-row.component';
import { PreviewRow, PreviewSourceKind, toPreviewRows } from './preview-rows.model';

export type StageViewportMode = 'mobile' | 'desktop';

export interface StageSelectionEvent {
  readonly id: string;
  readonly category: PreviewSourceKind | 'PROFILE';
}

export interface StageItemActionEvent {
  readonly id: string;
  readonly category: 'LINK' | 'BLOCK';
}

/**
 * Escenario central de previsualización (Zona A). Conserva modo `inert` por defecto y soporta modo
 * `interactive` tipo Canva con selector móvil/desktop, selección directa, acciones rápidas y D&D.
 */
@Component({
  selector: 'app-live-device-preview',
  standalone: true,
  imports: [PanelComponent, LinkButtonComponent, AvatarComponent, PublicLinkRowComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'complementary',
    'aria-label': 'Previsualizador móvil en tiempo real',
    'data-ui': 'live-mobile-device-preview',
  },
  templateUrl: './live-device-preview.component.html',
  styleUrl: './live-device-preview.component.css',
})
export class LiveDevicePreviewComponent {
  readonly profile = input.required<UserProfileSummary>();
  readonly nodes = input.required<readonly BioLinkNode[]>();
  readonly blocks = input<readonly ContentBlockDto[]>([]);
  readonly socialLinks = input<readonly SocialLinkDto[]>([]);
  readonly theme = input.required<ThemeTemplate>();
  readonly themeVariables = input.required<Readonly<Record<string, string>>>();
  readonly activeDesignName = input<string | null>(null);
  readonly interactive = input<boolean>(false);
  readonly selectedItemId = input<string | null>(null);
  readonly clicksByTargetId = input<Readonly<Record<string, number>>>({});
  readonly saving = input<boolean>(false);

  readonly itemSelected = output<StageSelectionEvent>();
  readonly quickMoveUp = output<StageItemActionEvent>();
  readonly quickMoveDown = output<StageItemActionEvent>();
  readonly quickToggleHide = output<StageItemActionEvent>();
  readonly quickDuplicateLink = output<string>();
  readonly quickDelete = output<StageItemActionEvent>();
  readonly quickReorderLinks = output<{ readonly sourceId: string; readonly targetId: string }>();

  protected readonly viewport = signal<StageViewportMode>('mobile');
  protected readonly draggingLinkId = signal<string | null>(null);

  protected readonly effectiveNodes = computed<readonly BioLinkNode[]>(() => {
    const customNodes = this.blocks()
      .filter((b) => b.active)
      .map((b) => toPublicBlockNode(b))
      .filter((node): node is BioLinkNode => node !== undefined);
    const combined = [...customNodes, ...this.nodes()];
    const socials = this.socialLinks();
    if (socials.length === 0) {
      return combined;
    }
    return [
      ...combined,
      {
        id: 'soc-live-preview',
        kind: 'SOCIAL_GROUP',
        title: 'Redes sociales',
        channels: socials.map(toSocialChannelItem),
        position: combined.length + 1,
        isActive: true,
      },
    ];
  });

  protected readonly activeCount = computed(
    () => this.effectiveNodes().filter((node) => node.isActive).length,
  );
  protected readonly rows = computed(() => toPreviewRows(this.effectiveNodes()));
  protected readonly publicLabel = computed(() => publicProfileLabel(this.profile().username));
  protected readonly panelTitle = computed(() =>
    this.interactive() ? 'Lienzo interactivo en vivo' : 'Espejo móvil en vivo',
  );
  protected readonly panelDescription = computed(() => {
    const customName = this.activeDesignName()?.trim();
    return customName
      ? `Diseño personalizado: ${customName}`
      : `Tema: ${this.theme().name} (${this.theme().studioAlias})`;
  });

  protected setViewport(mode: StageViewportMode): void {
    this.viewport.set(mode);
  }

  protected selectProfileHeader(): void {
    if (this.interactive()) {
      this.itemSelected.emit({ id: this.profile().id, category: 'PROFILE' });
    }
  }

  protected selectRow(row: PreviewRow): void {
    if (!this.interactive()) {
      return;
    }
    this.itemSelected.emit({
      id: row.sourceId ?? row.id,
      category: row.sourceKind ?? 'LINK',
    });
  }

  protected isRowSelected(row: PreviewRow): boolean {
    const targetId = row.sourceId ?? row.id;
    return this.interactive() && this.selectedItemId() === targetId;
  }

  protected clicksFor(row: PreviewRow): number {
    const targetId = row.sourceId ?? row.id;
    return this.clicksByTargetId()[targetId] ?? 0;
  }

  protected actionableCategory(row: PreviewRow): 'LINK' | 'BLOCK' | null {
    return row.sourceKind === 'LINK' || row.sourceKind === 'BLOCK' ? row.sourceKind : null;
  }

  protected handleDragStart(row: PreviewRow, event: DragEvent): void {
    if (!this.interactive() || row.sourceKind !== 'LINK') {
      return;
    }
    const id = row.sourceId ?? row.id;
    this.draggingLinkId.set(id);
    event.dataTransfer?.setData('text/plain', id);
  }

  protected handleDragOver(row: PreviewRow, event: DragEvent): void {
    if (this.interactive() && row.sourceKind === 'LINK' && this.draggingLinkId()) {
      event.preventDefault();
    }
  }

  protected handleDrop(row: PreviewRow, event: DragEvent): void {
    const sourceId = this.draggingLinkId();
    const targetId = row.sourceId ?? row.id;
    this.draggingLinkId.set(null);
    if (!this.interactive() || row.sourceKind !== 'LINK' || !sourceId || sourceId === targetId) {
      return;
    }
    event.preventDefault();
    this.quickReorderLinks.emit({ sourceId, targetId });
  }

  protected clearDrag(): void {
    this.draggingLinkId.set(null);
  }
}
