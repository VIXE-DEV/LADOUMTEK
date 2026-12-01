import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { parse } from 'cookie';
import { SESSION_COOKIE_NAME } from './auth.constants';
import { AuthenticatedRequest } from './auth.types';
import { AuthService } from './auth.service';

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.headers.authorization;
    const bearer = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    const cookieToken = parse(request.headers.cookie ?? '')[
      SESSION_COOKIE_NAME
    ];
    const token = bearer ?? cookieToken;
    if (!token) {
      throw new UnauthorizedException('Session requise.');
    }

    request.authSession = await this.authService.loadSession(token);
    return true;
  }
}
