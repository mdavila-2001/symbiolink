import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import { ButtonComponent, ButtonVariant } from '../../../../shared/components/atoms/button/button.component';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ChipComponent } from '../../../../shared/components/atoms/chip/chip.component';
import { TabListComponent } from '../../../../shared/components/atoms/tab-list/tab-list.component';
import { InteractiveState, SelectOption, TabItem, Tone } from '../../../../shared/components/atoms/atoms.model';
import { CheckboxComponent } from '../../../../shared/components/atoms/checkbox/checkbox.component';
import { RadioGroupComponent } from '../../../../shared/components/atoms/radio-group/radio-group.component';
import { SwitchComponent } from '../../../../shared/components/atoms/switch/switch.component';
import { NumberInputComponent } from '../../../../shared/components/atoms/number-input/number-input.component';
import { SelectComponent } from '../../../../shared/components/atoms/select/select.component';
import { TextareaComponent } from '../../../../shared/components/atoms/textarea/textarea.component';
import { TextInputComponent } from '../../../../shared/components/atoms/text-input/text-input.component';
import { SpinnerComponent } from '../../../../shared/components/atoms/spinner/spinner.component';

const SECTION_PARAM = 'section';
const ALL_SECTIONS = 'all';
const SHOWCASE_SECTIONS = ['button', 'spinner', 'badge', 'chip', 'tab-list', 'text-input', 'number-input', 'textarea', 'select', 'checkbox', 'radio-group', 'switch'] as const;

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

const TONES: readonly Tone[] = ['neutral', 'accent', 'success', 'warning', 'danger'];

interface ChipColumn extends StateColumn {
  readonly selectable: boolean;
  readonly selected: boolean;
  readonly removable: boolean;
}

const CHIP_COLUMNS: readonly ChipColumn[] = [
  { label: 'estático', state: 'idle', preview: undefined, selectable: false, selected: false, removable: false },
  { label: 'seleccionable', state: 'idle', preview: undefined, selectable: true, selected: false, removable: false },
  { label: 'hover', state: 'idle', preview: 'hover', selectable: true, selected: false, removable: false },
  { label: 'focus', state: 'idle', preview: 'focus', selectable: true, selected: false, removable: false },
  { label: 'seleccionado', state: 'idle', preview: undefined, selectable: true, selected: true, removable: false },
  { label: 'removible', state: 'idle', preview: undefined, selectable: false, selected: false, removable: true },
  { label: 'loading', state: 'loading', preview: undefined, selectable: true, selected: false, removable: false },
  { label: 'disabled', state: 'disabled', preview: undefined, selectable: true, selected: false, removable: false },
];

const SAMPLE_TABS: readonly TabItem[] = [
  { id: 'links', label: 'Enlaces' },
  { id: 'themes', label: 'Temas' },
  { id: 'stats', label: 'Métricas' },
  { id: 'billing', label: 'Plan', disabled: true },
];

interface FieldCell {
  readonly label: string;
  readonly filled: boolean;
  readonly error: string;
  readonly disabled: boolean;
  readonly preview: PreviewState;
}

const FIELD_ERROR = 'Mensaje de ejemplo';

const FIELD_CELLS: readonly FieldCell[] = [
  { label: 'vacío', filled: false, error: '', disabled: false, preview: undefined },
  { label: 'hover', filled: false, error: '', disabled: false, preview: 'hover' },
  { label: 'focus', filled: false, error: '', disabled: false, preview: 'focus' },
  { label: 'con valor', filled: true, error: '', disabled: false, preview: undefined },
  { label: 'invalid', filled: true, error: FIELD_ERROR, disabled: false, preview: undefined },
  { label: 'disabled', filled: false, error: '', disabled: true, preview: undefined },
];

interface ChoiceCell {
  readonly label: string;
  readonly checked: boolean;
  readonly error: string;
  readonly state: InteractiveState;
  readonly preview: PreviewState;
}

const CHECKBOX_CELLS: readonly ChoiceCell[] = [
  { label: 'off', checked: false, error: '', state: 'idle', preview: undefined },
  { label: 'on', checked: true, error: '', state: 'idle', preview: undefined },
  { label: 'hover', checked: false, error: '', state: 'idle', preview: 'hover' },
  { label: 'focus', checked: false, error: '', state: 'idle', preview: 'focus' },
  { label: 'invalid', checked: false, error: FIELD_ERROR, state: 'idle', preview: undefined },
  { label: 'disabled · off', checked: false, error: '', state: 'disabled', preview: undefined },
  { label: 'disabled · on', checked: true, error: '', state: 'disabled', preview: undefined },
];

const SWITCH_CELLS: readonly ChoiceCell[] = [
  { label: 'off', checked: false, error: '', state: 'idle', preview: undefined },
  { label: 'on', checked: true, error: '', state: 'idle', preview: undefined },
  { label: 'hover', checked: false, error: '', state: 'idle', preview: 'hover' },
  { label: 'focus', checked: false, error: '', state: 'idle', preview: 'focus' },
  { label: 'loading', checked: true, error: '', state: 'loading', preview: undefined },
  { label: 'disabled · off', checked: false, error: '', state: 'disabled', preview: undefined },
  { label: 'disabled · on', checked: true, error: '', state: 'disabled', preview: undefined },
];

const RADIO_CELLS: readonly ChoiceCell[] = [
  { label: 'normal', checked: true, error: '', state: 'idle', preview: undefined },
  { label: 'hover', checked: true, error: '', state: 'idle', preview: 'hover' },
  { label: 'focus', checked: true, error: '', state: 'idle', preview: 'focus' },
  { label: 'invalid', checked: false, error: FIELD_ERROR, state: 'idle', preview: undefined },
  { label: 'disabled', checked: true, error: '', state: 'disabled', preview: undefined },
];

const PLAN_OPTIONS: readonly SelectOption[] = [
  { value: 'basic', label: 'Básico' },
  { value: 'pro', label: 'Pro' },
  { value: 'team', label: 'Equipo', disabled: true },
];

const BADGE_SAMPLES = [
  { label: 'conteo', count: 3, text: '' },
  { label: 'desborde', count: 120, text: '' },
  { label: 'texto', count: undefined, text: 'Nuevo' },
] as const;

@Component({
  selector: 'app-ui-showcase-page',
  standalone: true,
  imports: [
    ButtonComponent,
    SpinnerComponent,
    BadgeComponent,
    ChipComponent,
    TabListComponent,
    TextInputComponent,
    NumberInputComponent,
    TextareaComponent,
    SelectComponent,
    CheckboxComponent,
    RadioGroupComponent,
    SwitchComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ui-showcase-page.component.html',
  styleUrl: './ui-showcase-page.component.css',
})
export class UiShowcasePageComponent {
  private readonly route = inject(ActivatedRoute);

  protected readonly buttonColumns = BUTTON_COLUMNS;
  protected readonly buttonVariants = BUTTON_VARIANTS;
  protected readonly sections = SHOWCASE_SECTIONS;
  protected readonly tones = TONES;
  protected readonly chipColumns = CHIP_COLUMNS;
  protected readonly badgeSamples = BADGE_SAMPLES;
  protected readonly sampleTabs = SAMPLE_TABS;
  protected readonly fieldCells = FIELD_CELLS;
  protected readonly planOptions = PLAN_OPTIONS;
  protected readonly checkboxCells = CHECKBOX_CELLS;
  protected readonly switchCells = SWITCH_CELLS;
  protected readonly radioCells = RADIO_CELLS;
  protected readonly activeTab = signal<string>(SAMPLE_TABS[0].id);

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
