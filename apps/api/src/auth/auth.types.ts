import type { Request } from 'express';
import {
  AccountRole,
  SessionClient,
  SessionType,
} from '../generated/prisma/client';
import { AccountProfile } from '@ladoumtek/shared';

export interface AuthenticatedSession {
  id: string;
  accountId: string | null;
  type: SessionType;
  client: SessionClient;
  expiresAt: string;
  roles: AccountRole[];
  account: AccountProfile | null;
}

export interface AuthenticatedRequest extends Request {
  authSession?: AuthenticatedSession;
}
