import { describe, expect, it } from 'vitest';
import {
  accountRoleLabel,
  accountStatusLabel,
  blockTypeLabel,
  cardStatusLabel,
  paymentStatusLabel,
  profileStatusLabel,
  subscriptionStatusLabel,
} from './status-labels';

describe('status-labels', () => {
  it('Given account states and roles, When mapped, Then they read in Spanish', () => {
    expect(accountStatusLabel('ACTIVE')).toBe('Activa');
    expect(accountStatusLabel('SUSPENDED')).toBe('Suspendida');
    expect(accountStatusLabel('PENDING_VERIFICATION')).toBe('Pendiente de verificación');
    expect(accountRoleLabel('ROLE_ADMIN')).toBe('Administrador');
    expect(accountRoleLabel('ROLE_USER')).toBe('Usuario');
  });

  it('Given subscription and payment states, When mapped, Then they read in Spanish', () => {
    expect(subscriptionStatusLabel('PAST_DUE')).toBe('Pago vencido');
    expect(subscriptionStatusLabel('CANCELED')).toBe('Cancelada');
    expect(subscriptionStatusLabel('EXPIRED')).toBe('Expirada');
    expect(paymentStatusLabel('SUCCEEDED')).toBe('Pagado');
    expect(paymentStatusLabel('REFUNDED')).toBe('Reembolsado');
  });

  it('Given card, profile and block values, When mapped, Then they read in Spanish', () => {
    expect(cardStatusLabel('BLOCKED')).toBe('Bloqueada');
    expect(profileStatusLabel('ACTIVE')).toBe('Publicado');
    expect(blockTypeLabel('MEDIA_EMBED')).toBe('Contenido multimedia');
  });

  it('Given a value the backend adds later, When mapped, Then it is shown as received instead of disappearing', () => {
    expect(accountStatusLabel('LOCKED')).toBe('LOCKED');
    expect(blockTypeLabel('CUSTOM_X')).toBe('CUSTOM_X');
  });
});
