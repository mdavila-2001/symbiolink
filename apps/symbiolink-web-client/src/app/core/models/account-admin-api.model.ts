export type AdminAccountRole = 'ROLE_ADMIN' | 'ROLE_USER';

export type AdminAccountStatus = 'ACTIVE' | 'SUSPENDED' | 'PENDING_VERIFICATION';

export type AdminAccountStatusFilter = 'ACTIVE' | 'SUSPENDED';

export interface AdminAccountsQuery {
  readonly page?: number;
  readonly size?: number;
  readonly q?: string;
  readonly status?: AdminAccountStatusFilter;
}

/** DTO de cada fila devuelta por `GET /api/v1/admin/users` (ms-identity). */
export interface AdminAccountItemDto {
  readonly accountId: string;
  readonly maskedEmail: string;
  readonly role: AdminAccountRole | string;
  readonly status: AdminAccountStatus | string;
  readonly createdAt: string;
}

/** DTO paginado devuelto por `GET /api/v1/admin/users` (ms-identity). */
export interface AdminAccountsPageDto {
  readonly items: readonly AdminAccountItemDto[];
  readonly page: number;
  readonly size: number;
  readonly totalElements: number;
  readonly totalPages: number;
}

/** DTO devuelto por `PATCH /api/v1/admin/users/:id/suspend` y `.../reactivate` (ms-identity). */
export interface AccountModerationDto {
  readonly accountId: string;
  readonly status: AdminAccountStatus | string;
}
