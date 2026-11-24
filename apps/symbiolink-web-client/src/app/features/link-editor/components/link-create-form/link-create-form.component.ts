import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { quotaLimitLabel } from '../../../../core/models/plan.model';
import { CreateLinkCommand } from '../../../../core/models/bio-link.model';
import type { LinkSourceCategory, LinkSourceDto } from '../../../../core/models/profile-api.model';
import { LinkSourceCatalogService } from '../../../../core/services/link-source-catalog.service';
import { InteractiveState } from '../../../../shared/components/atoms/atoms.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { SourceIconComponent } from '../../../../shared/components/atoms/source-icon/source-icon.component';
import { TextInputComponent } from '../../../../shared/components/atoms/text-input/text-input.component';
import { FormActionsComponent } from '../../../../shared/components/molecules/form-actions/form-actions.component';
import { LinkSourcePickerComponent } from '../../../../shared/components/molecules/link-source-picker/link-source-picker.component';
import { PanelComponent } from '../../../../shared/components/molecules/panel/panel.component';

const MIN_TITLE_LENGTH = 3;
const REQUIRED_URL_PREFIX = 'https://';

/** Formulario para añadir un nodo al árbol de enlaces con selector de fuente/ícono en BD. */
@Component({
  selector: 'app-link-create-form',
  standalone: true,
  imports: [
    PanelComponent,
    BadgeComponent,
    TextInputComponent,
    FormActionsComponent,
    ButtonComponent,
    SourceIconComponent,
    LinkSourcePickerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './link-create-form.component.html',
  styleUrl: './link-create-form.component.css',
})
export class LinkCreateFormComponent implements OnInit {
  private readonly catalog = inject(LinkSourceCatalogService);

  readonly remainingLinksQuota = input.required<number>();
  readonly linkCreated = output<CreateLinkCommand>();

  protected readonly catalogSources = this.catalog.sources;
  protected readonly remainingLabel = computed<string>(() => quotaLimitLabel(this.remainingLinksQuota()));

  protected readonly selectedSource = signal<LinkSourceDto | null>(null);
  protected readonly pickerOpen = signal<boolean>(false);
  protected readonly title = signal<string>('');
  protected readonly subtitle = signal<string>('');
  protected readonly targetUrl = signal<string>('');

  protected readonly urlHint = computed<string>(() => {
    const selected = this.selectedSource();
    return selected
      ? `Formato sugerido (${selected.name}): ${selected.urlPlaceholder}`
      : 'Incluye https:// al inicio (por ejemplo, https://tu-sitio.com).';
  });

  private readonly canCreate = computed<boolean>(
    () =>
      this.title().trim().length >= MIN_TITLE_LENGTH &&
      this.targetUrl().trim().startsWith(REQUIRED_URL_PREFIX),
  );

  protected readonly submitState = computed<InteractiveState>(() =>
    this.canCreate() ? 'idle' : 'disabled',
  );

  ngOnInit(): void {
    void this.catalog.ensureLoaded();
  }

  protected toggleSourcePicker(): void {
    this.pickerOpen.update((open) => !open);
  }

  protected onSourceSelected(source: LinkSourceDto): void {
    const previousBaseUrl = this.selectedSource()?.baseUrl;
    this.selectedSource.set(source);
    if (this.title().trim().length === 0) {
      this.title.set(source.name);
    }
    const currentUrl = this.targetUrl().trim();
    if (currentUrl.length === 0 || (previousBaseUrl && currentUrl === previousBaseUrl)) {
      this.targetUrl.set(source.baseUrl);
    }
    this.pickerOpen.set(false);
  }

  protected clearSelectedSource(): void {
    this.selectedSource.set(null);
  }

  protected onSourceSearch(criteria: { readonly q: string; readonly category: LinkSourceCategory | 'ALL' }): void {
    void this.catalog.search(criteria.q, criteria.category);
  }

  protected submitNewLink(event: Event): void {
    event.preventDefault();
    if (!this.canCreate()) {
      return;
    }
    const source = this.selectedSource();
    this.linkCreated.emit({
      title: this.title().trim(),
      subtitle: this.subtitle().trim(),
      targetUrl: this.targetUrl().trim(),
      ...(source ? { sourceCode: source.code, iconKey: source.iconKey } : {}),
    });
    this.title.set('');
    this.subtitle.set('');
    this.targetUrl.set('');
    this.selectedSource.set(null);
  }
}
