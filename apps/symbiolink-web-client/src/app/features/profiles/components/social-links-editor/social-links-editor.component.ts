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
import { ChipComponent } from '../../../../shared/components/atoms/chip/chip.component';
import { SourceIconComponent } from '../../../../shared/components/atoms/source-icon/source-icon.component';
import { TextInputComponent } from '../../../../shared/components/atoms/text-input/text-input.component';
import { FormActionsComponent } from '../../../../shared/components/molecules/form-actions/form-actions.component';
import { LinkSourcePickerComponent } from '../../../../shared/components/molecules/link-source-picker/link-source-picker.component';
import { PanelComponent } from '../../../../shared/components/molecules/panel/panel.component';
import { SocialLinkRowComponent } from '../social-link-row/social-link-row.component';

interface DraftSocialLink {
  readonly draftKey: string;
  readonly link: SocialLinkDto;
}

const POPULAR_SOURCE_CODES: ReadonlySet<string> = new Set([
  'github',
  'instagram',
  'linkedin',
  'x',
  'youtube',
  'tiktok',
  'whatsapp',
  'website',
]);

function serializeSocialLinks(links: readonly SocialLinkDto[]): string {
  return JSON.stringify(
    links.map((item) => ({
      id: item.id ?? '',
      code: (item.sourceCode ?? item.platform).toLowerCase(),
      url: item.url.trim(),
    })),
  );
}

@Component({
  selector: 'app-social-links-editor',
  standalone: true,
  imports: [
    PanelComponent,
    BadgeComponent,
    ChipComponent,
    TextInputComponent,
    ButtonComponent,
    SourceIconComponent,
    LinkSourcePickerComponent,
    FormActionsComponent,
    SocialLinkRowComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './social-links-editor.component.html',
  styleUrl: './social-links-editor.component.css',
})
export class SocialLinksEditorComponent implements OnInit {
  private readonly catalog = inject(LinkSourceCatalogService);
  private draftSequence = 0;

  readonly socialLinks = input<readonly SocialLinkDto[]>([]);
  readonly saving = input<boolean>(false);
  readonly saveNotice = input<string | null>(null);
  readonly clicksByTargetId = input<Readonly<Record<string, number>>>({});
  readonly totalProfileClicks = input<number>(0);
  readonly topTargetId = input<string | null>(null);

  readonly socialLinksSaved = output<readonly SocialLinkDto[]>();

  protected readonly catalogSources = this.catalog.sources;
  protected readonly draftItems = signal<readonly DraftSocialLink[]>([]);
  protected readonly composerOpen = signal<boolean>(true);
  protected readonly selectedSource = signal<LinkSourceDto>(
    DEFAULT_CATALOG_LINK_SOURCES.find((item) => item.code === 'github') ?? DEFAULT_CATALOG_LINK_SOURCES[0],
  );
  protected readonly urlInput = signal<string>('');
  protected readonly formError = signal<string>('');

  protected readonly quickSources = computed<readonly LinkSourceDto[]>(() =>
    this.catalogSources().filter((source) => POPULAR_SOURCE_CODES.has(source.code)),
  );
  protected readonly countBadge = computed<string>(
    () => `${this.draftItems().length}/${MAX_SOCIAL_LINKS}`,
  );
  protected readonly atMaxCapacity = computed<boolean>(
    () => this.draftItems().length >= MAX_SOCIAL_LINKS,
  );
  protected readonly isDirty = computed<boolean>(
    () =>
      serializeSocialLinks(this.draftItems().map((entry) => entry.link)) !==
      serializeSocialLinks(this.socialLinks()),
  );

  constructor() {
    effect(() => {
      this.resetDraftFromInput();
    });
  }

  ngOnInit(): void {
    void this.catalog.ensureLoaded();
  }

  protected toggleComposer(): void {
    this.composerOpen.update((open) => !open);
  }

  protected discardChanges(): void {
    this.resetDraftFromInput();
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
    const urlError = validateHttpsSocialUrl(this.urlInput());
    if (urlError !== null) {
      this.formError.set(urlError);
      return;
    }
    this.formError.set('');
    this.draftItems.update((list) => [...list, this.createDraftEntry(this.selectedSource(), this.urlInput())]);
    this.urlInput.set('');
  }

  protected updateUrlAt(index: number, nextUrl: string): void {
    this.draftItems.update((list) =>
      list.map((entry, idx) =>
        idx === index ? { ...entry, link: { ...entry.link, url: nextUrl } } : entry,
      ),
    );
  }

  protected moveUp(index: number): void {
    this.swapItems(index, index - 1);
  }

  protected moveDown(index: number): void {
    this.swapItems(index, index + 1);
  }

  protected removeAt(index: number): void {
    this.draftItems.update((list) => list.filter((_, idx) => idx !== index));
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
      this.draftItems().map(({ link }) => ({
        ...(link.id ? { id: link.id } : {}),
        platform: link.sourceCode ?? link.platform,
        sourceCode: link.sourceCode ?? link.platform,
        url: link.url,
      })),
    );
  }

  private resetDraftFromInput(): void {
    this.draftItems.set(this.socialLinks().map((link) => this.wrapLink(link)));
    this.formError.set('');
  }

  private createDraftEntry(source: LinkSourceDto, rawUrl: string): DraftSocialLink {
    return this.wrapLink({
      platform: source.code,
      sourceCode: source.code,
      sourceName: source.name,
      iconKey: source.iconKey,
      iconUrl: source.iconUrl ?? null,
      brandColor: source.brandColor ?? null,
      url: rawUrl.trim(),
    });
  }

  private wrapLink(link: SocialLinkDto): DraftSocialLink {
    this.draftSequence += 1;
    return { draftKey: link.id ?? `draft-${this.draftSequence}`, link };
  }

  private swapItems(fromIndex: number, toIndex: number): void {
    const current = [...this.draftItems()];
    if (fromIndex < 0 || toIndex < 0 || fromIndex >= current.length || toIndex >= current.length) {
      return;
    }
    [current[fromIndex], current[toIndex]] = [current[toIndex], current[fromIndex]];
    this.draftItems.set(current);
  }
}
