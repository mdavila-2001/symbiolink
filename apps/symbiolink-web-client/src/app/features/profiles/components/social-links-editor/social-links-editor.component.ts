import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import {
  DEFAULT_CATALOG_LINK_SOURCES,
  MAX_SOCIAL_LINKS,
  resolveSourceLabel,
  validateHttpsSocialUrl,
  type LinkSourceCategory,
  type LinkSourceDto,
  type SocialLinkDto,
} from '../../../../core/models/profile-api.model';
import { LinkSourceCatalogService } from '../../../../core/services/link-source-catalog.service';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { SourceIconComponent } from '../../../../shared/components/atoms/source-icon/source-icon.component';
import { TextInputComponent } from '../../../../shared/components/atoms/text-input/text-input.component';
import { LinkSourcePickerComponent } from '../../../../shared/components/molecules/link-source-picker/link-source-picker.component';
import { PanelComponent } from '../../../../shared/components/molecules/panel/panel.component';

@Component({
  selector: 'app-social-links-editor',
  standalone: true,
  imports: [
    PanelComponent,
    BadgeComponent,
    TextInputComponent,
    ButtonComponent,
    SourceIconComponent,
    LinkSourcePickerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './social-links-editor.component.html',
  styleUrl: './social-links-editor.component.css',
})
export class SocialLinksEditorComponent implements OnInit {
  private readonly catalog = inject(LinkSourceCatalogService);

  readonly socialLinks = input<readonly SocialLinkDto[]>([]);
  readonly saving = input<boolean>(false);
  readonly clicksByTargetId = input<Readonly<Record<string, number>>>({});
  readonly totalProfileClicks = input<number>(0);
  readonly topTargetId = input<string | null>(null);

  readonly socialLinksSaved = output<readonly SocialLinkDto[]>();

  protected readonly catalogSources = this.catalog.sources;
  protected readonly draftLinks = signal<readonly SocialLinkDto[]>([]);
  protected readonly selectedSource = signal<LinkSourceDto>(
    DEFAULT_CATALOG_LINK_SOURCES.find((item) => item.code === 'github') ?? DEFAULT_CATALOG_LINK_SOURCES[0],
  );
  protected readonly urlInput = signal<string>('');
  protected readonly formError = signal<string>('');

  protected readonly countBadge = computed<string>(
    () => `${this.draftLinks().length}/${MAX_SOCIAL_LINKS}`,
  );
  protected readonly atMaxCapacity = computed<boolean>(
    () => this.draftLinks().length >= MAX_SOCIAL_LINKS,
  );

  constructor() {
    effect(() => {
      this.draftLinks.set([...this.socialLinks()]);
      this.formError.set('');
    });
  }

  ngOnInit(): void {
    void this.catalog.ensureLoaded();
  }

  protected selectSource(source: LinkSourceDto): void {
    const previousBase = this.selectedSource().baseUrl;
    this.selectedSource.set(source);
    const current = this.urlInput().trim();
    if (current.length === 0 || current === previousBase) {
      this.urlInput.set(source.baseUrl);
    }
    this.formError.set('');
  }

  protected onSearch(criteria: { readonly q: string; readonly category: LinkSourceCategory | 'ALL' }): void {
    void this.catalog.search(criteria.q, criteria.category);
  }

  protected sourceNameFor(item: SocialLinkDto): string {
    const code = item.sourceCode ?? item.platform;
    const inCatalog = this.catalogSources().find((src) => src.code === code.toLowerCase());
    return item.sourceName ?? inCatalog?.name ?? resolveSourceLabel(code);
  }

  protected sourceIconKeyFor(item: SocialLinkDto): string {
    const code = item.sourceCode ?? item.platform;
    const inCatalog = this.catalogSources().find((src) => src.code === code.toLowerCase());
    return item.iconKey ?? inCatalog?.iconKey ?? code;
  }

  protected addSocialLink(): void {
    if (this.atMaxCapacity()) {
      this.formError.set(`Solo puedes configurar hasta ${MAX_SOCIAL_LINKS} redes sociales.`);
      return;
    }
    const source = this.selectedSource();
    const urlError = validateHttpsSocialUrl(this.urlInput());
    if (urlError !== null) {
      this.formError.set(urlError);
      return;
    }
    this.formError.set('');
    this.draftLinks.update((list) => [
      ...list,
      {
        platform: source.code,
        sourceCode: source.code,
        sourceName: source.name,
        iconKey: source.iconKey,
        iconUrl: source.iconUrl ?? null,
        brandColor: source.brandColor ?? null,
        url: this.urlInput().trim(),
      },
    ]);
    this.urlInput.set('');
  }

  protected moveUp(index: number): void {
    this.swapItems(index, index - 1);
  }

  protected moveDown(index: number): void {
    this.swapItems(index, index + 1);
  }

  protected removeAt(index: number): void {
    this.draftLinks.update((list) => list.filter((_, idx) => idx !== index));
    this.formError.set('');
  }

  protected clicksFor(id: string): number {
    return this.clicksByTargetId()[id] ?? 0;
  }

  protected sharePctFor(id: string): number {
    const total = this.totalProfileClicks();
    const clicks = this.clicksFor(id);
    return total > 0 && clicks > 0 ? Math.min(100, Math.round((clicks / total) * 100)) : 0;
  }

  protected saveChanges(): void {
    this.socialLinksSaved.emit(
      this.draftLinks().map((item) => ({
        ...(item.id ? { id: item.id } : {}),
        platform: item.sourceCode ?? item.platform,
        sourceCode: item.sourceCode ?? item.platform,
        url: item.url,
      })),
    );
  }

  private swapItems(fromIndex: number, toIndex: number): void {
    const current = [...this.draftLinks()];
    if (fromIndex < 0 || toIndex < 0 || fromIndex >= current.length || toIndex >= current.length) {
      return;
    }
    const temp = current[fromIndex];
    current[fromIndex] = current[toIndex];
    current[toIndex] = temp;
    this.draftLinks.set(current);
  }
}
