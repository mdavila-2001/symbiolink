import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import {
  asMediaEmbed,
  asSocialGroup,
  asStandardLink,
  BioLinkNode,
  LinkId,
} from '../../../../core/models/bio-link.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';

/** Fila del editor para un nodo del árbol: estado, metadatos por tipo y acciones de orden y visibilidad. */
@Component({
  selector: 'app-link-item-card',
  standalone: true,
  imports: [BadgeComponent, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './link-item-card.component.html',
  styleUrl: './link-item-card.component.css',
})
export class LinkItemCardComponent {
  readonly node = input.required<BioLinkNode>();
  readonly isFirst = input<boolean>(false);
  readonly isLast = input<boolean>(false);
  readonly isDragging = input<boolean>(false);

  readonly moveUpRequested = output<LinkId>();
  readonly moveDownRequested = output<LinkId>();
  readonly activationRequested = output<LinkId>();
  readonly deactivationRequested = output<LinkId>();
  readonly deleteRequested = output<LinkId>();
  readonly dragStarted = output<LinkId>();
  readonly dragDroppedOn = output<LinkId>();
  readonly dragEnded = output<void>();

  protected readonly standardLink = computed(() => asStandardLink(this.node()));
  protected readonly mediaEmbed = computed(() => asMediaEmbed(this.node()));
  protected readonly socialGroup = computed(() => asSocialGroup(this.node()));
  protected readonly scheduleBadge = computed(() => this.standardLink()?.scheduleLabel);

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
