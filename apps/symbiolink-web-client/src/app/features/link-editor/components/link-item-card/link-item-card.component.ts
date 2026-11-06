import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import {
  asMediaEmbed,
  asSocialGroup,
  asStandardLink,
  BioLinkNode,
  LinkId,
} from '../../../../core/models/bio-link.model';
import { Tone } from '../../../../shared/components/atoms/atoms.model';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { ChipComponent } from '../../../../shared/components/atoms/chip/chip.component';
import { ReorderHandleComponent } from '../../../../shared/components/molecules/reorder-handle/reorder-handle.component';

interface VisibilityChip {
  readonly label: string;
  readonly tone: Tone;
}

const VISIBLE: VisibilityChip = { label: 'Visible', tone: 'success' };
const PAUSED: VisibilityChip = { label: 'Pausado', tone: 'warning' };

@Component({
  selector: 'app-link-item-card',
  standalone: true,
  imports: [ButtonComponent, ChipComponent, ReorderHandleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './link-item-card.component.html',
  styleUrl: './link-item-card.component.css',
})
export class LinkItemCardComponent {
  readonly node = input.required<BioLinkNode>();
  readonly isFirst = input<boolean>(false);
  readonly isLast = input<boolean>(false);

  readonly moveUpRequested = output<LinkId>();
  readonly moveDownRequested = output<LinkId>();
  readonly activationRequested = output<LinkId>();
  readonly deactivationRequested = output<LinkId>();
  readonly deleteRequested = output<LinkId>();

  protected readonly standardLink = computed(() => asStandardLink(this.node()));
  protected readonly mediaEmbed = computed(() => asMediaEmbed(this.node()));
  protected readonly socialGroup = computed(() => asSocialGroup(this.node()));
  protected readonly scheduleLabel = computed(() => this.standardLink()?.scheduleLabel);
  protected readonly visibility = computed(() => (this.node().isActive ? VISIBLE : PAUSED));
  protected readonly toggleLabel = computed(() => (this.node().isActive ? 'Pausar' : 'Activar'));

  protected requestMoveUp(): void {
    this.moveUpRequested.emit(this.node().id);
  }

  protected requestMoveDown(): void {
    this.moveDownRequested.emit(this.node().id);
  }

  protected requestToggle(): void {
    const id = this.node().id;
    if (this.node().isActive) {
      this.deactivationRequested.emit(id);
    } else {
      this.activationRequested.emit(id);
    }
  }

  protected requestDelete(): void {
    this.deleteRequested.emit(this.node().id);
  }
}
