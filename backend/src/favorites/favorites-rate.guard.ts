import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { SessionRequest } from '../auth/session.guard';

@Injectable()
export class FavoritesRateGuard extends ThrottlerGuard {
  protected getTracker(request: SessionRequest): Promise<string> {
    return Promise.resolve(request.session.user.id);
  }
}
