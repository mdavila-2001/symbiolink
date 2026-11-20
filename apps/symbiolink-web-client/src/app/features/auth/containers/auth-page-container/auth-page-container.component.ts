import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { LoginCredentialsCommand, RegisterCredentialsCommand } from '../../../../core/models/bio-link.model';
import { ViewState } from '../../../../core/models/view-state.model';
import { WorkspaceFacadeService } from '../../../../core/services/workspace-facade.service';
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
    title: '1. Reclama tu URL personalizada',
    detail: 'Reserva tu identificador público único con acceso protegido.',
  },
  {
    title: '2. Plan Básico activado sin costo',
    detail: 'Comienza gratis con hasta 5 enlaces activos y temas optimizados.',
  },
  {
    title: '3. Publicación instantánea y analíticas',
    detail: 'Comparte tu perfil en redes sociales y mide visitas y clics en vivo.',
  },
];

@Component({
  selector: 'app-auth-page-container',
  standalone: true,
  imports: [
    BrandComponent,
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
  private readonly route = inject(ActivatedRoute);
  private readonly titleService = inject(Title);
  private readonly metaService = inject(Meta);

  readonly state = signal<ViewState>('LOADED');
  readonly mode = signal<AuthMode>('LOGIN');
  protected readonly submitting = signal<boolean>(false);
  protected readonly preferredDestination = signal<string>(DASHBOARD_ROUTE);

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
    return isInternal ? requested : this.preferredDestination();
  }
}
