import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { setTimeout } from 'node:timers/promises';

@Injectable()
export class GeoapifyRateService {
  private nextRequestAt = 0;

  async wait(maxWait = 2000) {
    const now = Date.now();
    const wait = Math.max(0, this.nextRequestAt - now);
    if (wait > maxWait)
      throw new HttpException(
        'Сервис геоданных занят, попробуйте позже',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    this.nextRequestAt = now + wait + 250;
    if (wait) await setTimeout(wait);
  }
}
