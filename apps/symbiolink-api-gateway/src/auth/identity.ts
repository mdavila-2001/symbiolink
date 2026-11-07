import type { Request } from 'express';

export interface Identity {
  readonly accountId: string;
  readonly role: string;
  readonly jti: string;
}

export type AuthenticatedRequest = Request & { identity?: Identity };
