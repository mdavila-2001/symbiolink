import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { LoginCredentialsCommand, RegisterCredentialsCommand } from '../../../../core/models/bio-link.model';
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

const DASHBOARD_ROUTE = '/dashboard';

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
    PageHeaderComponent,
    PanelComponent,
    LinkButtonComponent,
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
  private readonly route = inject(ActivatedRoute);
  private readonly titleService = inject(Title);
  private readonly metaService = inject(Meta);

  readonly state = signal<ViewState>('LOADED');
  readonly mode = signal<AuthMode>('REGISTER');
  protected readonly submitting = signal<boolean>(false);

  protected readonly publicProfilePath = `/${DEFAULT_PUBLIC_USERNAME}`;
  protected readonly pipelineSteps = PIPELINE_STEPS;

  ngOnInit(): void {
    this.titleService.setTitle('SymbioLink · Onboarding y Autenticación');
    this.metaService.updateTag({ name: 'robots', content: 'noindex, nofollow' });
  }

  protected handleRegistration(command: RegisterCredentialsCommand): Promise<void> {
    return this.submit(() => this.facade.completeOnboarding(command));
  }

  protected handleLogin(credentials: LoginCredentialsCommand): Promise<void> {
    return this.submit(() => this.facade.signIn(credentials));
  }

  private async submit(action: () => Promise<void>): Promise<void> {
    this.state.set('LOADING');
    this.submitting.set(true);
    try {
      await action();
      this.state.set('LOADED');
      await this.router.navigateByUrl(this.destinationAfterSignIn());
    } catch (error) {
      this.facade.recordProblem(error);
      this.state.set(this.facade.viewState());
    } finally {
      this.submitting.set(false);
    }
  }

  /** `returnUrl` solo se acepta como ruta interna (`/algo`); cualquier otra cosa vuelve al dashboard. */
  private destinationAfterSignIn(): string {
    const requested = this.route.snapshot.queryParamMap.get('returnUrl');
    const isInternal = requested !== null && requested.startsWith('/') && !requested.startsWith('//');
    return isInternal ? requested : DASHBOARD_ROUTE;
  }
}
