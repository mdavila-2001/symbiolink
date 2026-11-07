import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  input,
  OnDestroy,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { ButtonComponent } from '../button/button.component';
import { describedByFor, FieldShellComponent } from '../field-shell/field-shell.component';

const BYTES_PER_KIB = 1024;
const BYTES_PER_MIB = BYTES_PER_KIB * BYTES_PER_KIB;
const DEFAULT_MAX_FILE_SIZE_BYTES = 5 * BYTES_PER_MIB;
const IMAGE_MIME_PREFIX = 'image/';
const WILDCARD_SUFFIX = '/*';

export const ERROR_FILE_TOO_LARGE = 'El archivo supera el tamaño máximo permitido';
export const ERROR_FILE_TYPE_NOT_ALLOWED = 'Tipo de archivo no permitido';

function matchesToken(file: File, token: string): boolean {
  if (token.startsWith('.')) {
    return file.name.toLowerCase().endsWith(token.toLowerCase());
  }
  if (token.endsWith(WILDCARD_SUFFIX)) {
    return file.type.startsWith(token.slice(0, -1));
  }
  return file.type === token;
}

/** Aplica la misma regla que el atributo `accept`: extensión, comodín de tipo o tipo exacto. */
export function matchesAccept(file: File, accept: string): boolean {
  const tokens = accept
    .split(',')
    .map((token) => token.trim())
    .filter((token) => token.length > 0);
  return tokens.length === 0 || tokens.some((token) => matchesToken(file, token));
}

export function formatBytes(bytes: number): string {
  if (bytes < BYTES_PER_KIB) {
    return `${bytes} B`;
  }
  if (bytes < BYTES_PER_MIB) {
    return `${(bytes / BYTES_PER_KIB).toFixed(1)} KB`;
  }
  return `${(bytes / BYTES_PER_MIB).toFixed(1)} MB`;
}

@Component({
  selector: 'app-file-input',
  standalone: true,
  imports: [FieldShellComponent, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './file-input.component.html',
  styleUrl: './file-input.component.css',
})
export class FileInputComponent implements OnDestroy {
  readonly fieldId = input.required<string>();
  readonly label = input.required<string>();
  readonly hint = input<string>('');
  readonly error = input<string>('');
  readonly required = input<boolean>(false);
  readonly disabled = input<boolean>(false);
  readonly accept = input<string>('');
  readonly maxSizeBytes = input<number>(DEFAULT_MAX_FILE_SIZE_BYTES);
  readonly buttonLabel = input<string>('Seleccionar archivo');
  readonly clearLabel = input<string>('Quitar archivo');

  readonly fileSelected = output<File>();
  readonly fileCleared = output<void>();

  private readonly nativeInput = viewChild.required<ElementRef<HTMLInputElement>>('nativeInput');
  private readonly internalError = signal('');

  protected readonly file = signal<File | undefined>(undefined);
  protected readonly previewUrl = signal<string | undefined>(undefined);
  protected readonly shownError = computed(() => this.error() || this.internalError());
  protected readonly isInvalid = computed(() => this.shownError().length > 0);
  protected readonly describedBy = computed(() =>
    describedByFor({ fieldId: this.fieldId(), hint: this.hint(), error: this.shownError() }),
  );
  protected readonly sizeLabel = computed(() => formatBytes(this.file()?.size ?? 0));

  /** Valida y recibe un archivo; público para que el showcase pueda precargar una muestra. */
  acceptFile(file: File): void {
    const rejection = this.rejectionFor(file);
    this.internalError.set(rejection ?? '');
    if (rejection !== undefined) {
      return;
    }
    this.releasePreview();
    this.file.set(file);
    this.previewUrl.set(
      file.type.startsWith(IMAGE_MIME_PREFIX) ? URL.createObjectURL(file) : undefined,
    );
    this.fileSelected.emit(file);
  }

  ngOnDestroy(): void {
    this.releasePreview();
  }

  protected onFileChange(event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) {
      return;
    }
    const chosen: File | undefined = target.files?.[0];
    if (chosen instanceof File) {
      this.acceptFile(chosen);
    }
  }

  protected clear(): void {
    this.releasePreview();
    this.file.set(undefined);
    this.internalError.set('');
    this.nativeInput().nativeElement.value = '';
    this.fileCleared.emit();
  }

  private rejectionFor(file: File): string | undefined {
    if (!matchesAccept(file, this.accept())) {
      return ERROR_FILE_TYPE_NOT_ALLOWED;
    }
    return file.size > this.maxSizeBytes() ? ERROR_FILE_TOO_LARGE : undefined;
  }

  private releasePreview(): void {
    const url = this.previewUrl();
    if (url !== undefined) {
      URL.revokeObjectURL(url);
      this.previewUrl.set(undefined);
    }
  }
}
