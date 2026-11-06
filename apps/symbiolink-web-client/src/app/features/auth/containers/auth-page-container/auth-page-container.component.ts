import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { RegisterCredentialsCommand } from '../../../../core/models/bio-link.model';
import { DEFAULT_PUBLIC_USERNAME } from '../../../../core/models/public-site.model';
import { ViewState } from '../../../../core/models/view-state.model';
import { WorkspaceFacadeService } from '../../../../core/services/workspace-facade.service';
import { LinkButtonComponent } from '../../../../shared/components/atoms/link-button/link-button.component';
import { BrandComponent } from '../../../../shared/components/molecules/brand/brand.component';
import { PageHeaderComponent } from '../../../../shared/components/molecules/page-header/page-header.component';
import { PanelComponent } from '../../../../shared/components/molecules/panel/panel.component';
import {
  EmptyStateCardComponent,
  ProblemDetailsBannerComponent,
  QuotaUpgradeModalComponent,
  SkeletonLoaderComponent,
} from '../../../../shared/components/view-states';
import { LoginFormComponent } from '../../components/login-form/login-form.component';
import { RegisterFormComponent } from '../../components/register-form/register-form.component';

type AuthMode = 'REGISTER' | 'LOGIN';

interface PipelineStep {
  readonly title: string;
  readonly detail: string;
}

const PIPELINE_STEPS: readonly PipelineStep[] = [
  {
    title: 'Identidad y Outbox (ms-identity)',
    detail: 'Persistencia Argon2id y publicación atómica del evento de registro.',
  },
  {
    title: 'Suscripción Inicial (ms-plan)',
    detail: 'Activación idempotente de Plan Básico ($0.00) con estrategia de cuotas.',
  },
  {
    title: 'Derechos de Perfil (ms-profile)',
    detail: 'Reserva de 1 perfil activo, 5 enlaces públicos y protección anti-IDOR.',
  },
];

@Component({
  selector: 'app-auth-page-container',
  standalone: true,
  imports: [
    BrandComponent,
    LinkButtonComponent,
    PageHeaderComponent,
    PanelComponent,
    RegisterFormComponent,
    LoginFormComponent,
    SkeletonLoaderComponent,
    EmptyStateCardComponent,
    QuotaUpgradeModalComponent,
    ProblemDetailsBannerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './auth-page-container.component.html',
  styleUrl: './auth-page-container.component.css',
})
export class AuthPageContainerComponent implements OnInit {
  protected readonly facade = inject(WorkspaceFacadeService);
  private readonly router = inject(Router);
  private readonly titleService = inject(Title);
  private readonly metaService = inject(Meta);

  readonly state = signal<ViewState>('LOADED');
  readonly mode = signal<AuthMode>('REGISTER');

  protected readonly publicRoute = ['/', DEFAULT_PUBLIC_USERNAME];
  protected readonly pipelineSteps = PIPELINE_STEPS;

  ngOnInit(): void {
    this.titleService.setTitle('SymbioLink · Onboarding y Autenticación');
    this.metaService.updateTag({ name: 'robots', content: 'noindex, nofollow' });
  }

  handleRegistration(command: RegisterCredentialsCommand): void {
    this.facade.registerAccountAndClaimUsername(command);
    void this.router.navigate(['/dashboard']);
  }

  handleLogin(): void {
    this.state.set('LOADED');
    void this.router.navigate(['/dashboard']);
  }

  protected openRegisterForm(): void {
    this.mode.set('REGISTER');
    this.state.set('LOADED');
  }

  protected showLoadedState(): void {
    this.state.set('LOADED');
  }

  protected showLogin(): void {
    this.mode.set('LOGIN');
  }

  protected showRegister(): void {
    this.mode.set('REGISTER');
  }
}
