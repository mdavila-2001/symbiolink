import type { UserProfileSummary } from './bio-link.model';

export interface CreateProfileRequest {
  readonly displayName?: string;
}

export interface ClaimUsernameRequest {
  readonly username: string;
}

/** Respuesta de `POST /profiles` y `POST /profiles/{id}/claim-username` (ms-profile). */
export interface ProfileDto {
  readonly id: string;
  readonly username: string | null;
  readonly displayName: string;
  readonly status: 'PENDING' | 'ACTIVE' | 'SUSPENDED';
}

/** ms-profile solo devuelve cuatro campos: el resto del resumen conserva la base (datos de demostración). */
export function toUserProfileSummary(
  dto: ProfileDto,
  accountId: string,
  base: UserProfileSummary,
): UserProfileSummary {
  return {
    ...base,
    id: dto.id,
    accountId,
    username: dto.username ?? base.username,
    displayName: dto.displayName,
    status: dto.status === 'SUSPENDED' ? 'SUSPENDED' : 'ACTIVE',
  };
}
