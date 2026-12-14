import {
  ForbiddenException,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';

import type { Environment } from '../config/environment';

@Injectable()
export class SameOriginGuard implements CanActivate {
  constructor(private readonly config: ConfigService<Environment, true>) {}

  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request>();
    if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return true;
    const allowed = this.config.get('WEB_ORIGIN', { infer: true });
    const origins = new Set([allowed]);
    if (this.config.get('NODE_ENV', { infer: true }) !== 'production') {
      const local = new URL(allowed);
      if (local.hostname === '127.0.0.1' || local.hostname === 'localhost') {
        local.hostname =
          local.hostname === 'localhost' ? '127.0.0.1' : 'localhost';
        origins.add(local.origin);
      }
    }
    if (!request.headers.origin || !origins.has(request.headers.origin)) {
      throw new ForbiddenException(
        'Запрос отклонён, откройте форму на сайте Waypoint',
      );
    }
    return true;
  }
}
