import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthenticatedRequest } from './auth.types';
import { REQUIRED_PERMISSION_KEY } from './require-permission.decorator';
import { PermissionService } from './permission.service';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly permissions: PermissionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermission = this.reflector.getAllAndOverride<string>(
      REQUIRED_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!requiredPermission) return true;
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const accountId = request.authSession?.accountId ?? null;
    const rawScopeId = request.params?.sheepfoldId;
    const scopeId = typeof rawScopeId === 'string' ? rawScopeId : undefined;
    if (
      !(await this.permissions.hasPermission(
        accountId,
        requiredPermission,
        scopeId,
      ))
    ) {
      throw new ForbiddenException('Habilitation insuffisante.');
    }
    return true;
  }
}
