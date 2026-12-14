import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';

import { SESSION_COOKIE } from './session.constants';
import { SessionService } from './session.service';

export function readSessionCookie(request: Request) {
  const value = (request.cookies as Record<string, unknown> | undefined)?.[
    SESSION_COOKIE
  ];
  return typeof value === 'string' ? value : undefined;
}

export type SessionRequest = Request & {
  session: Awaited<ReturnType<SessionService['authenticate']>>;
};

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly sessions: SessionService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<SessionRequest>();
    request.session = await this.sessions.authenticate(
      readSessionCookie(request),
    );
    return true;
  }
}
