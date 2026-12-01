import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AccountRole, SessionType } from '../generated/prisma/client';
import { AuthenticatedRequest } from './auth.types';
import { REQUIRED_ROLES_KEY } from './require-roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<AccountRole[]>(
      REQUIRED_ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!requiredRoles?.length) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const session = request.authSession;
    if (
      session?.type !== SessionType.ADMINISTRATOR ||
      !session.roles.some((role) => requiredRoles.includes(role))
    ) {
      throw new ForbiddenException('Habilitation insuffisante.');
    }
    return true;
  }
}
