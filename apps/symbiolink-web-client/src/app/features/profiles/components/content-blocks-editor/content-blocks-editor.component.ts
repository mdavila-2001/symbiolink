import { ChangeDetectionStrategy, Component, effect, input, output, signal } from '@angular/core';
import {
  parseBlockConfig,
  type ContentBlockDto,
  type CreateBlockApiRequest,
  type CustomBlockType,
  type UpdateBlockApiRequest,
} from '../../../../core/models/blocks-api.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { FileInputComponent } from '../../../../shared/components/atoms/file-input/file-input.component';
import { PanelComponent } from '../../../../shared/components/molecules/panel/panel.component';
import { blockTypeLabel } from '../../../../core/models/status-labels';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp';

interface BlockFormDraft {
  readonly heading: string;
  readonly body: string;
  readonly caption: string;
  readonly imageUrl: string;
  readonly altText: string;
  readonly linkUrl: string;
  readonly label: string;
  readonly email: string;
  readonly phone: string;
  readonly location: string;
  readonly website: string;
  readonly dividerStyle: string;
  readonly dividerLabel: string;
  readonly dividerSpacingPx: string;
}

const EMPTY_DRAFT: BlockFormDraft = {
  heading: '',
  body: '',
  caption: '',
  imageUrl: '',
  altText: '',
  linkUrl: '',
  label: '',
  email: '',
  phone: '',
  location: '',
  website: '',
  dividerStyle: 'SOLID',
  dividerLabel: '',
  dividerSpacingPx: '20',
};

@Component({
  selector: 'app-content-blocks-editor',
  standalone: true,
  imports: [PanelComponent, BadgeComponent, ButtonComponent, FileInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './content-blocks-editor.component.html',
  styleUrl: './content-blocks-editor.component.css',
})
export class ContentBlocksEditorComponent {
  protected readonly blockTypeLabel = blockTypeLabel;

  readonly blocks = input<readonly ContentBlockDto[]>([]);
  readonly saving = input<boolean>(false);
  readonly uploadingImage = input<boolean>(false);
  readonly uploadedImageUrl = input<string | null>(null);

  readonly blockCreated = output<CreateBlockApiRequest>();
  readonly blockUpdated = output<{ id: string; request: UpdateBlockApiRequest }>();
  readonly blockDeleted = output<string>();
  readonly blocksReordered = output<readonly string[]>();
  readonly imageUploadRequested = output<File>();

  protected readonly selectedType = signal<CustomBlockType>('HEADER');
  protected readonly draft = signal<BlockFormDraft>(EMPTY_DRAFT);
  protected readonly editingBlockId = signal<string | null>(null);
  protected readonly validationError = signal<string | null>(null);
  protected readonly imageAccept = ALLOWED_IMAGE_ACCEPT;
  protected readonly maxImageBytes = MAX_IMAGE_BYTES;

  constructor() {
    effect(() => {
      const uploadedUrl = this.uploadedImageUrl();
      if (uploadedUrl) {
        this.draft.update((d) => ({ ...d, imageUrl: uploadedUrl }));
      }
    });
  }

  protected selectCreateType(type: CustomBlockType): void {
    this.editingBlockId.set(null);
    this.selectedType.set(type);
    this.draft.set(EMPTY_DRAFT);
    this.validationError.set(null);
  }

  protected updateField(field: keyof BlockFormDraft, event: Event): void {
    const target = event.target;
    if (
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement
    ) {
      this.draft.update((d) => ({ ...d, [field]: target.value }));
      this.validationError.set(null);
    }
  }

  protected handleFileSelected(file: File): void {
    this.imageUploadRequested.emit(file);
  }

  protected startEdit(block: ContentBlockDto): void {
    const type = block.type as CustomBlockType;
    this.selectedType.set(type);
    this.editingBlockId.set(block.id);
    this.validationError.set(null);
    this.draft.set(draftFromConfig(block.configuration));
  }

  protected cancelEdit(): void {
    this.editingBlockId.set(null);
    this.draft.set(EMPTY_DRAFT);
    this.validationError.set(null);
  }

  protected submitForm(event: Event): void {
    event.preventDefault();
    const type = this.selectedType();
    const payload = buildConfigPayload(type, this.draft());
    if (typeof payload !== 'string') {
      this.validationError.set(payload.error);
      return;
    }
    const editId = this.editingBlockId();
    if (editId) {
      this.blockUpdated.emit({ id: editId, request: { configuration: payload } });
      this.editingBlockId.set(null);
    } else {
      this.blockCreated.emit({ type, sortOrder: this.blocks().length, configuration: payload });
    }
    this.draft.set(EMPTY_DRAFT);
  }

  protected toggleBlockActive(block: ContentBlockDto): void {
    this.blockUpdated.emit({ id: block.id, request: { active: !block.active } });
  }

  protected moveBlock(index: number, offset: -1 | 1): void {
    const current = [...this.blocks()];
    const target = index + offset;
    if (target < 0 || target >= current.length) {
      return;
    }
    [current[index], current[target]] = [current[target], current[index]];
    this.blocksReordered.emit(current.map((b) => b.id));
  }

  protected summarizeBlock(block: ContentBlockDto): string {
    const cfg = parseBlockConfig(block.configuration);
    if (block.type === 'HEADER') {
      return String(cfg['heading'] ?? cfg['text'] ?? 'Encabezado');
    }
    if (block.type === 'MEDIA_EMBED') {
      return String(cfg['caption'] ?? 'Imagen multimedia');
    }
    if (block.type === 'DIVIDER') {
      const dividerLabel = typeof cfg['label'] === 'string' && cfg['label'].trim() ? cfg['label'] : '';
      const style = typeof cfg['style'] === 'string' ? cfg['style'] : 'SOLID';
      return dividerLabel ? `Separador · ${dividerLabel}` : `Separador (${style})`;
    }
    return String(cfg['label'] ?? 'Contacto');
  }
}

function draftFromConfig(rawConfig: string): BlockFormDraft {
  const cfg = parseBlockConfig(rawConfig);
  const str = (key: string) => (typeof cfg[key] === 'string' ? (cfg[key] as string) : '');
  const spacing = typeof cfg['spacingPx'] === 'number' ? String(cfg['spacingPx']) : '20';
  return {
    heading: str('heading') || str('text'),
    body: str('body'),
    caption: str('caption'),
    imageUrl: str('imageUrl'),
    altText: str('altText'),
    linkUrl: str('linkUrl'),
    label: str('label'),
    email: str('email'),
    phone: str('phone'),
    location: str('location'),
    website: str('website'),
    dividerStyle: str('style') || 'SOLID',
    dividerLabel: str('label'),
    dividerSpacingPx: spacing,
  };
}

function buildConfigPayload(
  type: CustomBlockType,
  draft: BlockFormDraft,
): string | { readonly error: string } {
  if (type === 'HEADER') {
    const heading = draft.heading.trim();
    if (!heading) {
      return { error: 'El bloque HEADER requiere un título.' };
    }
    const body = draft.body.trim();
    return JSON.stringify({ heading, ...(body ? { body } : {}) });
  }
  if (type === 'MEDIA_EMBED') {
    return buildMediaPayload(draft);
  }
  if (type === 'DIVIDER') {
    return buildDividerPayload(draft);
  }
  return buildContactPayload(draft);
}

const DIVIDER_SPACING_MIN = 4;
const DIVIDER_SPACING_MAX = 64;

function buildDividerPayload(draft: BlockFormDraft): string | { readonly error: string } {
  const style = draft.dividerStyle.trim().toUpperCase() || 'SOLID';
  const spacing = Number(draft.dividerSpacingPx || '20');
  if (!Number.isInteger(spacing) || spacing < DIVIDER_SPACING_MIN || spacing > DIVIDER_SPACING_MAX) {
    return { error: 'El espaciado del separador debe estar entre 4 y 64 px.' };
  }
  const label = draft.dividerLabel.trim();
  return JSON.stringify({
    style,
    spacingPx: spacing,
    ...(label ? { label } : {}),
  });
}

function buildMediaPayload(draft: BlockFormDraft): string | { readonly error: string } {
  const caption = draft.caption.trim();
  const imageUrl = draft.imageUrl.trim();
  if (!caption || !imageUrl) {
    return { error: 'El bloque MEDIA_EMBED requiere título y URL o imagen subida.' };
  }
  const altText = draft.altText.trim();
  const linkUrl = draft.linkUrl.trim();
  return JSON.stringify({
    caption,
    imageUrl,
    ...(altText ? { altText } : {}),
    ...(linkUrl ? { linkUrl } : {}),
  });
}

function buildContactPayload(draft: BlockFormDraft): string | { readonly error: string } {
  const label = draft.label.trim();
  const email = draft.email.trim();
  const phone = draft.phone.trim();
  const location = draft.location.trim();
  const website = draft.website.trim();
  if (!label || (!email && !phone && !location && !website)) {
    return { error: 'El bloque CONTACT requiere etiqueta y al menos un medio de contacto.' };
  }
  return JSON.stringify({
    label,
    ...(email ? { email } : {}),
    ...(phone ? { phone } : {}),
    ...(location ? { location } : {}),
    ...(website ? { website } : {}),
  });
}
