import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import { ButtonComponent, ButtonVariant } from '../../../../shared/components/atoms/button/button.component';
import { InteractiveState } from '../../../../shared/components/atoms/atoms.model';
import { SpinnerComponent } from '../../../../shared/components/atoms/spinner/spinner.component';

const SECTION_PARAM = 'section';
const ALL_SECTIONS = 'all';
const SHOWCASE_SECTIONS = ['button', 'spinner'] as const;

type ShowcaseSection = (typeof SHOWCASE_SECTIONS)[number];
type PreviewState = 'hover' | 'focus' | undefined;

interface StateColumn {
  readonly label: string;
  readonly state: InteractiveState;
  readonly preview: PreviewState;
}

const BUTTON_COLUMNS: readonly StateColumn[] = [
  { label: 'idle', state: 'idle', preview: undefined },
  { label: 'hover', state: 'idle', preview: 'hover' },
  { label: 'focus', state: 'idle', preview: 'focus' },
  { label: 'disabled', state: 'disabled', preview: undefined },
  { label: 'loading', state: 'loading', preview: undefined },
];

const BUTTON_VARIANTS: readonly ButtonVariant[] = ['primary', 'secondary', 'tertiary', 'danger'];

@Component({
  selector: 'app-ui-showcase-page',
  standalone: true,
  imports: [ButtonComponent, SpinnerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ui-showcase-page.component.html',
  styleUrl: './ui-showcase-page.component.css',
})
export class UiShowcasePageComponent {
  private readonly route = inject(ActivatedRoute);

  protected readonly buttonColumns = BUTTON_COLUMNS;
  protected readonly buttonVariants = BUTTON_VARIANTS;
  protected readonly sections = SHOWCASE_SECTIONS;

  private readonly requested = toSignal(
    this.route.queryParamMap.pipe(map((params) => params.get(SECTION_PARAM) ?? ALL_SECTIONS)),
    { initialValue: ALL_SECTIONS },
  );

  protected readonly isUnknown = computed(
    () => this.requested() !== ALL_SECTIONS && !this.isKnown(this.requested()),
  );

  protected isVisible(section: ShowcaseSection): boolean {
    return this.requested() === ALL_SECTIONS || this.requested() === section;
  }

  private isKnown(value: string): value is ShowcaseSection {
    return (SHOWCASE_SECTIONS as readonly string[]).includes(value);
  }
}
