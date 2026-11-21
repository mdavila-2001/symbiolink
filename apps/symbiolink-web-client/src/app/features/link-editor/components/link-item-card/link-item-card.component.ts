import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import {
  asMediaEmbed,
  asSocialGroup,
  asStandardLink,
  BioLinkNode,
  LinkId,
  ScheduleLinkCommand,
  UpdateLinkCommand,
} from '../../../../core/models/bio-link.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { SourceIconComponent } from '../../../../shared/components/atoms/source-icon/source-icon.component';

const MIN_EDIT_TITLE_LENGTH = 3;
const REQUIRED_EDIT_URL_PREFIX = 'https://';

/** Fila del editor para un nodo del árbol: estado, metadatos por tipo y acciones de orden, edición y visibilidad. */
@Component({
  selector: 'app-link-item-card',
  standalone: true,
  imports: [BadgeComponent, ButtonComponent, SourceIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './link-item-card.component.html',
  styleUrl: './link-item-card.component.css',
})
export class LinkItemCardComponent {
  readonly node = input.required<BioLinkNode>();
  readonly isFirst = input<boolean>(false);
  readonly isLast = input<boolean>(false);
  readonly isDragging = input<boolean>(false);
  readonly totalProfileClicks = input<number>(0);
  readonly isTopPerformed = input<boolean>(false);

  protected readonly clickSharePct = computed<number>(() => {
    const link = this.standardLink();
    const total = this.totalProfileClicks();
    if (!link || total <= 0 || link.clicksCount <= 0) {
      return 0;
    }
    return Math.min(100, Math.round((link.clicksCount / total) * 100));
  });

  readonly moveUpRequested = output<LinkId>();
  readonly moveDownRequested = output<LinkId>();
  readonly activationRequested = output<LinkId>();
  readonly deactivationRequested = output<LinkId>();
  readonly deleteRequested = output<LinkId>();
  readonly updateRequested = output<UpdateLinkCommand>();
  readonly scheduleRequested = output<ScheduleLinkCommand>();
  readonly dragStarted = output<LinkId>();
  readonly dragDroppedOn = output<LinkId>();
  readonly dragEnded = output<void>();

  protected readonly editing = signal<boolean>(false);
  protected readonly editTitle = signal<string>('');
  protected readonly editSubtitle = signal<string>('');
  protected readonly editTargetUrl = signal<string>('');
  protected readonly scheduling = signal<boolean>(false);
  protected readonly scheduleStartInput = signal<string>('');
  protected readonly scheduleEndInput = signal<string>('');

  protected readonly standardLink = computed(() => asStandardLink(this.node()));
  protected readonly mediaEmbed = computed(() => asMediaEmbed(this.node()));
  protected readonly socialGroup = computed(() => asSocialGroup(this.node()));
  protected readonly scheduleBadge = computed(() => this.standardLink()?.scheduleLabel);
  protected readonly canSaveEdit = computed<boolean>(
    () =>
      this.editTitle().trim().length >= MIN_EDIT_TITLE_LENGTH &&
      this.editTargetUrl().trim().startsWith(REQUIRED_EDIT_URL_PREFIX),
  );

  protected startEdit(): void {
    const link = this.standardLink();
    if (!link) {
      return;
    }
    this.editTitle.set(link.title);
    this.editSubtitle.set(link.subtitle);
    this.editTargetUrl.set(link.targetUrl);
    this.editing.set(true);
  }

  protected cancelEdit(): void {
    this.editing.set(false);
  }

  protected startSchedule(): void {
    const link = this.standardLink();
    this.scheduleStartInput.set(toLocalDateTimeValue(link?.scheduleStart));
    this.scheduleEndInput.set(toLocalDateTimeValue(link?.scheduleEnd));
    this.editing.set(false);
    this.scheduling.set(true);
  }

  protected cancelSchedule(): void {
    this.scheduling.set(false);
  }

  protected submitSchedule(event: Event): void {
    event.preventDefault();
    this.scheduleRequested.emit({
      id: this.node().id,
      scheduleStart: toIsoInstant(this.scheduleStartInput()),
      scheduleEnd: toIsoInstant(this.scheduleEndInput()),
    });
    this.scheduling.set(false);
  }

  protected clearSchedule(): void {
    this.scheduleStartInput.set('');
    this.scheduleEndInput.set('');
    this.scheduleRequested.emit({
      id: this.node().id,
      scheduleStart: null,
      scheduleEnd: null,
    });
    this.scheduling.set(false);
  }

  protected submitEdit(event: Event): void {
    event.preventDefault();
    if (!this.canSaveEdit()) {
      return;
    }
    this.updateRequested.emit({
      id: this.node().id,
      title: this.editTitle().trim(),
      subtitle: this.editSubtitle().trim(),
      targetUrl: this.editTargetUrl().trim(),
    });
    this.editing.set(false);
  }

  protected readInputValue(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected requestToggle(): void {
    const id = this.node().id;
    if (this.node().isActive) {
      this.deactivationRequested.emit(id);
    } else {
      this.activationRequested.emit(id);
    }
  }

  protected handleDragStart(event: DragEvent): void {
    event.dataTransfer?.setData('text/plain', this.node().id);
    this.dragStarted.emit(this.node().id);
  }

  protected handleDragOver(event: DragEvent): void {
    event.preventDefault();
  }

  protected handleDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragDroppedOn.emit(this.node().id);
  }
}

function toIsoInstant(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const date = new Date(trimmed);
  return Number.isNaN(date.getTime()) ? trimmed : date.toISOString();
}

function toLocalDateTimeValue(iso?: string | null): string {
  if (!iso) {
    return '';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
