import { ChangeDetectionStrategy, Component, effect, input, output, signal } from '@angular/core';
import type {
  StandardLinkNode,
  UpdateLinkCommand,
  UserProfileSummary,
} from '../../../../core/models/bio-link.model';
import type { ContentBlockDto } from '../../../../core/models/blocks-api.model';
import type { StudioSectionTab } from '../../../../core/models/studio.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { PanelComponent } from '../../../../shared/components/molecules/panel/panel.component';
import type { PreviewSourceKind } from '../../../live-preview/components/live-device-preview/preview-rows.model';
import { blockTypeLabel } from '../../../../core/models/status-labels';

/**
 * Inspector contextual derecho estilo Canva: muestra accesos rápidos de creación o edita
 * directamente el elemento seleccionado en el lienzo central.
 */
@Component({
  selector: 'app-studio-inspector',
  standalone: true,
  imports: [PanelComponent, BadgeComponent, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './studio-inspector.component.html',
  styleUrl: './studio-inspector.component.css',
})
export class StudioInspectorComponent {
  protected readonly blockTypeLabel = blockTypeLabel;

  readonly selectedCategory = input<PreviewSourceKind | 'PROFILE' | null>(null);
  readonly profile = input.required<UserProfileSummary>();
  readonly selectedLink = input<StandardLinkNode | undefined>(undefined);
  readonly selectedBlock = input<ContentBlockDto | undefined>(undefined);
  readonly socialLinksCount = input<number>(0);
  readonly clicksCount = input<number>(0);
  readonly saving = input<boolean>(false);

  readonly openSectionRequested = output<StudioSectionTab>();
  readonly profileSaved = output<{ readonly displayName: string; readonly bio: string }>();
  readonly linkSaved = output<UpdateLinkCommand>();
  readonly linkToggledActive = output<{ readonly id: string; readonly currentlyActive: boolean }>();
  readonly linkDeleted = output<string>();
  readonly blockToggledActive = output<{ readonly id: string; readonly currentlyActive: boolean }>();
  readonly blockDeleted = output<string>();
  readonly selectionCleared = output<void>();

  protected readonly profileName = signal<string>('');
  protected readonly profileBio = signal<string>('');
  protected readonly linkTitle = signal<string>('');
  protected readonly linkSubtitle = signal<string>('');
  protected readonly linkUrl = signal<string>('');

  constructor() {
    effect(() => {
      const p = this.profile();
      this.profileName.set(p.displayName);
      this.profileBio.set(p.bio);
    });
    effect(() => {
      const link = this.selectedLink();
      if (link) {
        this.linkTitle.set(link.title);
        this.linkSubtitle.set(link.subtitle);
        this.linkUrl.set(link.targetUrl);
      }
    });
  }

  protected submitProfile(event: Event): void {
    event.preventDefault();
    const displayName = this.profileName().trim();
    if (!displayName) {
      return;
    }
    this.profileSaved.emit({ displayName, bio: this.profileBio().trim() });
  }

  protected submitLink(event: Event): void {
    event.preventDefault();
    const link = this.selectedLink();
    const title = this.linkTitle().trim();
    const targetUrl = this.linkUrl().trim();
    if (!link || !title || !targetUrl) {
      return;
    }
    this.linkSaved.emit({
      id: link.id,
      title,
      subtitle: this.linkSubtitle().trim(),
      targetUrl,
      sourceCode: link.sourceCode ?? null,
      iconKey: link.iconKey ?? null,
    });
  }

  protected readInput(target: EventTarget | null): string {
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
      return target.value;
    }
    return '';
  }
}
