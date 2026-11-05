import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import {
  LoginCredentialsCommand,
  RegisterCredentialsCommand,
} from '../../../core/models/bio-link.model';
import { ViewState } from '../../../core/models/view-state.model';
import { WorkspaceFacadeService } from '../../../core/services/workspace-facade.service';
import { EmptyStateCardComponent } from '../../../shared/components/view-states/empty-state-card.component';
import { ProblemDetailsBannerComponent } from '../../../shared/components/view-states/problem-details-banner.component';
import { QuotaUpgradeModalComponent } from '../../../shared/components/view-states/quota-upgrade-modal.component';
import { SkeletonLoaderComponent } from '../../../shared/components/view-states/skeleton-loader.component';
import { LoginFormComponent } from '../components/login-form.component';
import { RegisterFormComponent } from '../components/register-form.component';

@Component({
  selector: 'app-auth-page-container',
  standalone: true,
  imports: [
    RouterLink,
    RegisterFormComponent,
    LoginFormComponent,
    SkeletonLoaderComponent,
    EmptyStateCardComponent,
    QuotaUpgradeModalComponent,
    ProblemDetailsBannerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="sl-studio-main" style="max-width: 1120px; padding-top: 48px;">
      <header class="sl-studio-header">
        <div>
          <div class="sl-brand-row" style="padding: 0 0 12px;">
            <span class="sl-brand-mark" aria-hidden="true">S</span>
            <span class="sl-brand-name">SymbioLink</span>
          </div>
          <h1 class="sl-studio-title">Onboarding y reclamo de identificador público</h1>
          <p class="sl-studio-subtitle">
            Registra tu cuenta con Argon2id y activa tu fachada pública en menos de un minuto.
          </p>
        </div>
        <div style="display: flex; gap: 10px;">
          <a class="sl-btn sl-btn-secondary" routerLink="/valeria.arch">Ver fachada pública</a>
          <a class="sl-btn sl-btn-secondary" routerLink="/dashboard">Ir al estudio</a>
        </div>
      </header>

      @switch (state()) {
        @case ('LOADING') {
          <app-skeleton-loader [rows]="3" ariaLabel="Verificando sesión y preparando formulario" />
        }
        @case ('EMPTY') {
          <app-empty-state-card
            title="Sin cuentas activas en esta sesión"
            description="Inicia el registro para crear tu cuenta y aprovisionar el Plan Básico."
            actionLabel="Abrir formulario de registro"
            (actionTriggered)="state.set('LOADED')"
          />
        }
        @case ('QUOTA_LOCKED_403') {
          <app-quota-upgrade-modal
            [quotaContext]="facade.quotaLockContext()"
            (upgradeRequested)="facade.upgradeToProPlan()"
            (dismissed)="state.set('LOADED')"
          />
        }
        @case ('ERROR') {
          <app-problem-details-banner
            [problem]="facade.lastProblemDetails()"
            (retryRequested)="state.set('LOADED')"
          />
        }
        @case ('LOADED') {
          <div class="sl-studio-grid">
            <div>
              @if (mode() === 'REGISTER') {
                <app-register-form
                  (registerSubmitted)="handleRegistration($event)"
                  (switchToLoginRequested)="mode.set('LOGIN')"
                />
              } @else {
                <app-login-form
                  (loginSubmitted)="handleLogin($event)"
                  (switchToRegisterRequested)="mode.set('REGISTER')"
                />
              }
            </div>

            <aside class="sl-panel" data-ui="auth-pipeline-preview">
              <h2 class="sl-panel-title">Aprovisionamiento transaccional</h2>
              <p class="sl-panel-description">
                Al confirmar el alta, tres microservicios coordinan tus derechos iniciales:
              </p>
              <ul style="list-style: none; padding: 0; margin: 16px 0 0; display: flex; flex-direction: column; gap: 12px;">
                <li style="padding: 12px; border-radius: var(--sl-radius-sm); background-color: var(--sl-color-surface-subtle);">
                  <strong style="font-size: 0.875rem; display: block;">Identidad y Outbox (ms-identity)</strong>
                  <span style="font-size: 0.8125rem; color: var(--sl-color-ink-secondary);">
                    Persistencia Argon2id y publicación atómica del evento de registro.
                  </span>
                </li>
                <li style="padding: 12px; border-radius: var(--sl-radius-sm); background-color: var(--sl-color-surface-subtle);">
                  <strong style="font-size: 0.875rem; display: block;">Suscripción Inicial (ms-plan)</strong>
                  <span style="font-size: 0.8125rem; color: var(--sl-color-ink-secondary);">
                    Activación idempotente de Plan Básico ($0.00) con estrategia de cuotas.
                  </span>
                </li>
                <li style="padding: 12px; border-radius: var(--sl-radius-sm); background-color: var(--sl-color-surface-subtle);">
                  <strong style="font-size: 0.875rem; display: block;">Derechos de Perfil (ms-profile)</strong>
                  <span style="font-size: 0.8125rem; color: var(--sl-color-ink-secondary);">
                    Reserva de 1 perfil activo, 5 enlaces públicos y protección anti-IDOR.
                  </span>
                </li>
              </ul>
            </aside>
          </div>
        }
      }
    </main>
  `,
})
export class AuthPageContainerComponent implements OnInit {
  readonly facade = inject(WorkspaceFacadeService);
  private readonly router = inject(Router);
  private readonly titleService = inject(Title);
  private readonly metaService = inject(Meta);

  readonly state = signal<ViewState>('LOADED');
  readonly mode = signal<'REGISTER' | 'LOGIN'>('REGISTER');

  ngOnInit(): void {
    this.titleService.setTitle('SymbioLink · Onboarding y Autenticación');
    this.metaService.updateTag({ name: 'robots', content: 'noindex, nofollow' });
  }

  handleRegistration(command: RegisterCredentialsCommand): void {
    this.facade.registerAccountAndClaimUsername(command);
    void this.router.navigate(['/dashboard']);
  }

  handleLogin(_command: LoginCredentialsCommand): void {
    this.state.set('LOADED');
    void this.router.navigate(['/dashboard']);
  }
}
