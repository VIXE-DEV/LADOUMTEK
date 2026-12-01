import { SetMetadata } from '@nestjs/common';
import { AccountRole } from '../generated/prisma/client';

export const REQUIRED_ROLES_KEY = 'required_roles';

export const RequireRoles = (...roles: AccountRole[]) =>
  SetMetadata(REQUIRED_ROLES_KEY, roles);
