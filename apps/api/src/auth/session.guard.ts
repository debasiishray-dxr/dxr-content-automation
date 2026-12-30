import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import type { AuthenticatedRequest } from './auth.types';
import { AuthService } from './auth.service';

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const cookieName = this.authService.getCookieName();
    const cookies = request.cookies as Record<string, string | undefined> | undefined;
    const rawToken = cookies?.[cookieName];

    const auth = await this.authService.validateSessionToken(rawToken);
    if (!auth) {
      throw new UnauthorizedException('Authentication required.');
    }

    request.auth = auth;
    return true;
  }
}
