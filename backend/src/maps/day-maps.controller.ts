import {
  BadRequestException,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { SessionGuard, type SessionRequest } from '../auth/session.guard';
import { DayMapsService } from './day-maps.service';
import { RouteRateGuard } from './route-rate.guard';
import { routeQuerySchema } from './route.schema';

@Controller('trips/:tripId/map/days')
@UseGuards(SessionGuard, RouteRateGuard)
export class DayMapsController {
  constructor(private readonly days: DayMapsService) {}

  private date(value: string) {
    if (!z.iso.date().safeParse(value).success)
      throw new BadRequestException('Укажите корректную дату');
    return value;
  }

  @Get(':date')
  @Header('Cache-Control', 'private, no-store')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  get(
    @Req() request: SessionRequest,
    @Param(
      'tripId',
      new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 }),
    )
    tripId: string,
    @Param('date') date: string,
  ) {
    return this.days.get(request.session.user.id, tripId, this.date(date));
  }

  @Get(':date/route')
  @Header('Cache-Control', 'private, no-store')
  @Throttle({ default: { limit: 12, ttl: 60_000 } })
  route(
    @Req() request: SessionRequest,
    @Param(
      'tripId',
      new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 }),
    )
    tripId: string,
    @Param('date') date: string,
    @Query() query: unknown,
  ) {
    const parsed = routeQuerySchema.safeParse(query);
    if (!parsed.success)
      throw new BadRequestException(
        'Проверьте способ передвижения и обновите план',
      );
    return this.days.route(
      request.session.user.id,
      tripId,
      this.date(date),
      parsed.data,
    );
  }
}
