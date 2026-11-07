import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import {
  FormActionsAlign,
  FormActionsComponent,
} from '../../../../shared/components/molecules/form-actions/form-actions.component';
import { TemplateCardComponent } from '../../../../shared/components/molecules/template-card/template-card.component';
import { PublicLinkRowComponent } from '../../../../shared/components/molecules/public-link-row/public-link-row.component';
import { ThemeEngineService } from '../../../../core/services/theme-engine.service';
import { ViewStateInspectorComponent } from '../../../../shared/components/molecules/view-state-inspector/view-state-inspector.component';
import { PasswordStrengthMeterComponent } from '../../../../shared/components/molecules/password-strength-meter/password-strength-meter.component';
import { LoginFormComponent } from '../../../../features/auth/components/login-form/login-form.component';
import { RegisterFormComponent } from '../../../../features/auth/components/register-form/register-form.component';
import { PublicProfileHeaderComponent } from '../../../../features/public-profile/components/public-profile-header/public-profile-header.component';
import { SuspendedProfileNoticeComponent } from '../../../../features/public-profile/components/suspended-profile-notice/suspended-profile-notice.component';
import { CompositeBlockRendererComponent } from '../../../../features/public-profile/components/composite-block-renderer/composite-block-renderer.component';
import { LiveDevicePreviewComponent } from '../../../../features/live-preview/components/live-device-preview/live-device-preview.component';
import { TemplateSelectorComponent } from '../../../../features/themes/components/template-selector/template-selector.component';
import { DashboardNavbarComponent } from '../../../../features/dashboard/components/dashboard-navbar/dashboard-navbar.component';
import { ProfileSwitcherDropdownComponent } from '../../../../features/profiles/components/profile-switcher-dropdown/profile-switcher-dropdown.component';
import { LinkCreateFormComponent } from '../../../../features/link-editor/components/link-create-form/link-create-form.component';
import { LinkItemCardComponent } from '../../../../features/link-editor/components/link-item-card/link-item-card.component';
import {
  SAMPLE_NODES,
  SAMPLE_PAUSED_LINK,
  SAMPLE_PROFILE,
  SAMPLE_PROFILES,
  SAMPLE_QUOTA,
  SAMPLE_QUOTA_PRO,
  SAMPLE_PROBLEM,
  SAMPLE_QUOTA_LOCKS,
  STRENGTH_SAMPLES,
} from '../../showcase-fixtures.model';
import {
  EmptyStateCardComponent,
  ProblemDetailsBannerComponent,
  QuotaUpgradeModalComponent,
  SkeletonLoaderComponent,
} from '../../../../shared/components/view-states';
import { PasswordFieldComponent } from '../../../../shared/components/molecules/password-field/password-field.component';
import { BrandComponent } from '../../../../shared/components/molecules/brand/brand.component';
import { PageHeaderComponent } from '../../../../shared/components/molecules/page-header/page-header.component';
import {
  PanelComponent,
  PanelTone,
} from '../../../../shared/components/molecules/panel/panel.component';
import {
  TemplateAvailability,
  TemplateId,
  ThemeTemplate,
} from '../../../../core/models/theme-template.model';
import { AvatarComponent } from '../../../../shared/components/atoms/avatar/avatar.component';
import { LinkButtonComponent } from '../../../../shared/components/atoms/link-button/link-button.component';
import {
  ButtonComponent,
  ButtonVariant,
} from '../../../../shared/components/atoms/button/button.component';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ChipComponent } from '../../../../shared/components/atoms/chip/chip.component';
import { TabListComponent } from '../../../../shared/components/atoms/tab-list/tab-list.component';
import {
  InteractiveState,
  PhoneValue,
  SelectOption,
  TabItem,
  Tone,
} from '../../../../shared/components/atoms/atoms.model';
import { CheckboxComponent } from '../../../../shared/components/atoms/checkbox/checkbox.component';
import { PhoneInputComponent } from '../../../../shared/components/atoms/phone-input/phone-input.component';
import { RadioGroupComponent } from '../../../../shared/components/atoms/radio-group/radio-group.component';
import { SwitchComponent } from '../../../../shared/components/atoms/switch/switch.component';
import { DateInputComponent } from '../../../../shared/components/atoms/date-input/date-input.component';
import { FileInputComponent } from '../../../../shared/components/atoms/file-input/file-input.component';
import { NumberInputComponent } from '../../../../shared/components/atoms/number-input/number-input.component';
import { SelectComponent } from '../../../../shared/components/atoms/select/select.component';
import { TextareaComponent } from '../../../../shared/components/atoms/textarea/textarea.component';
import { TextInputComponent } from '../../../../shared/components/atoms/text-input/text-input.component';
import { SpinnerComponent } from '../../../../shared/components/atoms/spinner/spinner.component';

const SECTION_PARAM = 'section';
const ALL_SECTIONS = 'all';

/** Secciones agrupadas por nivel atómico; `tools/capture-atoms.mjs` replica la lista plana. */
export const SHOWCASE_GROUPS = [
  {
    level: 'atoms',
    label: 'Átomos',
    sections: [
      'button',
      'link-button',
      'avatar',
      'spinner',
      'badge',
      'chip',
      'tab-list',
      'text-input',
      'number-input',
      'textarea',
      'select',
      'checkbox',
      'radio-group',
      'switch',
      'file-input',
      'date-input',
      'phone-input',
    ],
  },
  {
    level: 'molecules',
    label: 'Moléculas',
    sections: [
      'panel',
      'page-header',
      'brand',
      'form-actions',
      'password-field',
      'password-strength-meter',
      'view-state-inspector',
      'public-link-row',
      'template-card',
    ],
  },
  {
    level: 'organisms',
    label: 'Organismos',
    sections: [
      'skeleton-loader',
      'empty-state-card',
      'problem-details-banner',
      'quota-upgrade-modal',
      'login-form',
      'register-form',
      'link-create-form',
      'link-item-card',
      'profile-switcher-dropdown',
      'dashboard-navbar',
      'template-selector',
      'live-device-preview',
      'composite-block-renderer',
      'public-profile-header',
      'suspended-profile-notice',
    ],
  },
] as const;

export const SHOWCASE_SECTIONS: readonly string[] = SHOWCASE_GROUPS.flatMap(
  (group) => group.sections,
);

/** Fecha fija para que las capturas del calendario sean reproducibles. */
const SHOWCASE_TODAY = '2026-11-06';
const SAMPLE_BIRTH_DATE = '1990-07-15';
const SAMPLE_IMAGE_NAME = 'retrato.svg';
const SAMPLE_IMAGE_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#2546f0"/><circle cx="48" cy="38" r="16" fill="#fff"/><path d="M16 88c4-20 20-28 32-28s28 8 32 28z" fill="#fff"/></svg>';

type ShowcaseSection = (typeof SHOWCASE_GROUPS)[number]['sections'][number];
const SAMPLE_AVATAR_SRC = '/assets/valeria-portrait.svg';
const LINK_BUTTON_TARGET = '/dev/ui';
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

const FORM_ACTIONS_ALIGNS: readonly FormActionsAlign[] = ['start', 'end', 'between'];

/** Temas del catálogo sobre los que se muestran las piezas de la Zona A. */
const THEMED_STAGE_IDS: readonly TemplateId[] = ['minimal', 'dark'];

const PANEL_TONES: readonly PanelTone[] = ['default', 'subtle', 'warning', 'danger'];

const TONES: readonly Tone[] = ['neutral', 'accent', 'success', 'warning', 'danger'];

interface ChipColumn extends StateColumn {
  readonly selectable: boolean;
  readonly selected: boolean;
  readonly removable: boolean;
}

const CHIP_COLUMNS: readonly ChipColumn[] = [
  {
    label: 'estático',
    state: 'idle',
    preview: undefined,
    selectable: false,
    selected: false,
    removable: false,
  },
  {
    label: 'seleccionable',
    state: 'idle',
    preview: undefined,
    selectable: true,
    selected: false,
    removable: false,
  },
  {
    label: 'hover',
    state: 'idle',
    preview: 'hover',
    selectable: true,
    selected: false,
    removable: false,
  },
  {
    label: 'focus',
    state: 'idle',
    preview: 'focus',
    selectable: true,
    selected: false,
    removable: false,
  },
  {
    label: 'seleccionado',
    state: 'idle',
    preview: undefined,
    selectable: true,
    selected: true,
    removable: false,
  },
  {
    label: 'removible',
    state: 'idle',
    preview: undefined,
    selectable: false,
    selected: false,
    removable: true,
  },
  {
    label: 'loading',
    state: 'loading',
    preview: undefined,
    selectable: true,
    selected: false,
    removable: false,
  },
  {
    label: 'disabled',
    state: 'disabled',
    preview: undefined,
    selectable: true,
    selected: false,
    removable: false,
  },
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
    LinkButtonComponent,
    AvatarComponent,
    PanelComponent,
    PageHeaderComponent,
    BrandComponent,
    FormActionsComponent,
    PasswordFieldComponent,
    PasswordStrengthMeterComponent,
    ViewStateInspectorComponent,
    PublicLinkRowComponent,
    TemplateCardComponent,
    SkeletonLoaderComponent,
    EmptyStateCardComponent,
    ProblemDetailsBannerComponent,
    QuotaUpgradeModalComponent,
    LoginFormComponent,
    RegisterFormComponent,
    LinkCreateFormComponent,
    LinkItemCardComponent,
    ProfileSwitcherDropdownComponent,
    DashboardNavbarComponent,
    TemplateSelectorComponent,
    LiveDevicePreviewComponent,
    CompositeBlockRendererComponent,
    PublicProfileHeaderComponent,
    SuspendedProfileNoticeComponent,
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
    FileInputComponent,
    DateInputComponent,
    PhoneInputComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ui-showcase-page.component.html',
  styleUrl: './ui-showcase-page.component.css',
})
export class UiShowcasePageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly themeEngine = inject(ThemeEngineService);

  protected readonly templateSamples: readonly {
    readonly template: ThemeTemplate;
    readonly availability: TemplateAvailability;
  }[] = [
    { template: this.themeEngine.findById('minimal'), availability: 'active' },
    { template: this.themeEngine.findById('dark'), availability: 'available' },
    { template: this.themeEngine.findById('creator'), availability: 'locked' },
  ];

  protected readonly themedStages = THEMED_STAGE_IDS.map((id) => ({
    id,
    theme: this.themeEngine.findById(id),
    variables: this.themeEngine.toCssVariablesMap(this.themeEngine.findById(id).tokens),
  }));

  protected readonly buttonColumns = BUTTON_COLUMNS;
  protected readonly buttonVariants = BUTTON_VARIANTS;
  protected readonly groups = SHOWCASE_GROUPS;
  protected readonly sampleAvatarSrc = SAMPLE_AVATAR_SRC;
  protected readonly linkButtonTarget = LINK_BUTTON_TARGET;
  protected readonly tones = TONES;
  protected readonly panelTones = PANEL_TONES;
  protected readonly strengthSamples = STRENGTH_SAMPLES;
  protected readonly sampleProblem = SAMPLE_PROBLEM;
  protected readonly sampleNodes = SAMPLE_NODES;
  protected readonly samplePausedLink = SAMPLE_PAUSED_LINK;
  protected readonly sampleProfile = SAMPLE_PROFILE;
  protected readonly sampleProfiles = SAMPLE_PROFILES;
  protected readonly sampleQuota = SAMPLE_QUOTA;
  protected readonly sampleQuotaPro = SAMPLE_QUOTA_PRO;
  protected readonly catalog = this.themeEngine.catalog();
  protected readonly catalogSize = this.catalog.length;
  protected readonly sampleQuotaLocks = SAMPLE_QUOTA_LOCKS;
  protected readonly formActionsAligns = FORM_ACTIONS_ALIGNS;
  protected readonly chipColumns = CHIP_COLUMNS;
  protected readonly badgeSamples = BADGE_SAMPLES;
  protected readonly sampleTabs = SAMPLE_TABS;
  protected readonly fieldCells = FIELD_CELLS;
  protected readonly planOptions = PLAN_OPTIONS;
  protected readonly checkboxCells = CHECKBOX_CELLS;
  protected readonly switchCells = SWITCH_CELLS;
  protected readonly radioCells = RADIO_CELLS;
  protected readonly showcaseToday = SHOWCASE_TODAY;
  protected readonly samplePhone: PhoneValue = { iso2: 'AR', nationalNumber: '91123456789' };
  protected readonly sampleBirthDate = SAMPLE_BIRTH_DATE;
  protected readonly fieldError = FIELD_ERROR;

  private readonly sampleFile = viewChild<FileInputComponent>('sampleFile');
  private readonly sampleDate = viewChild<DateInputComponent>('sampleDate');
  protected readonly activeTab = signal<string>(SAMPLE_TABS[0].id);

  private readonly requested = toSignal(
    this.route.queryParamMap.pipe(map((params) => params.get(SECTION_PARAM) ?? ALL_SECTIONS)),
    { initialValue: ALL_SECTIONS },
  );

  constructor() {
    afterNextRender(() => this.preloadRequestedSample());
  }

  protected readonly isUnknown = computed(
    () => this.requested() !== ALL_SECTIONS && !this.isKnown(this.requested()),
  );

  /** Carga la imagen de muestra o abre el calendario solo cuando esa sección se pidió explícitamente. */
  private preloadRequestedSample(): void {
    if (this.requested() === 'file-input') {
      const file = new File([SAMPLE_IMAGE_SVG], SAMPLE_IMAGE_NAME, { type: 'image/svg+xml' });
      this.sampleFile()?.acceptFile(file);
    }
    if (this.requested() === 'date-input') {
      this.sampleDate()?.openPicker();
    }
  }

  protected isVisible(section: ShowcaseSection): boolean {
    return this.requested() === ALL_SECTIONS || this.requested() === section;
  }

  private isKnown(value: string): value is ShowcaseSection {
    return SHOWCASE_SECTIONS.includes(value);
  }
}
