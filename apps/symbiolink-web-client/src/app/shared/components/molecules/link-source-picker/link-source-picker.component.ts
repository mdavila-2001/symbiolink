import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import {
  LINK_SOURCE_CATEGORIES,
  LINK_SOURCE_CATEGORY_LABELS,
  type LinkSourceCategory,
  type LinkSourceDto,
} from '../../../../core/models/profile-api.model';
import { SourceIconComponent } from '../../atoms/source-icon/source-icon.component';
import { TextInputComponent } from '../../atoms/text-input/text-input.component';

const FILTER_OPTIONS: ReadonlyArray<{ readonly value: LinkSourceCategory | 'ALL'; readonly label: string }> = [
  { value: 'ALL', label: 'Todas' },
  ...LINK_SOURCE_CATEGORIES.map((category) => ({
    value: category,
    label: LINK_SOURCE_CATEGORY_LABELS[category],
  })),
];

@Component({
  selector: 'app-link-source-picker',
  standalone: true,
  imports: [SourceIconComponent, TextInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './link-source-picker.component.html',
  styleUrl: './link-source-picker.component.css',
})
export class LinkSourcePickerComponent {
  readonly sources = input.required<readonly LinkSourceDto[]>();
  readonly selectedCode = input<string>('');
  readonly disabled = input<boolean>(false);
  readonly fieldId = input<string>('link-source-search');
  readonly label = input<string>('Buscar fuente o plataforma');
  readonly placeholder = input<string>('Ej. Portafolio, Spotify, Behance, GitHub...');

  readonly sourceSelected = output<LinkSourceDto>();
  readonly searchChanged = output<{ readonly q: string; readonly category: LinkSourceCategory | 'ALL' }>();

  protected readonly searchQuery = signal<string>('');
  protected readonly activeCategory = signal<LinkSourceCategory | 'ALL'>('ALL');
  protected readonly filterOptions = FILTER_OPTIONS;

  protected readonly filteredSources = computed<readonly LinkSourceDto[]>(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const category = this.activeCategory();
    return this.sources().filter((source) => {
      if (!source.active) {
        return false;
      }
      if (category !== 'ALL' && source.category !== category) {
        return false;
      }
      if (q.length === 0) {
        return true;
      }
      return (
        source.name.toLowerCase().includes(q) ||
        source.code.toLowerCase().includes(q) ||
        source.category.toLowerCase().includes(q)
      );
    });
  });

  protected onSearchInput(value: string): void {
    this.searchQuery.set(value);
    this.searchChanged.emit({ q: value, category: this.activeCategory() });
  }

  protected selectCategory(category: LinkSourceCategory | 'ALL'): void {
    this.activeCategory.set(category);
    this.searchChanged.emit({ q: this.searchQuery(), category });
  }

  protected chooseSource(source: LinkSourceDto): void {
    if (this.disabled()) {
      return;
    }
    this.sourceSelected.emit(source);
  }
}
