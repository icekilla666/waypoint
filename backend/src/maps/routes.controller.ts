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
import { SessionGuard, type SessionRequest } from '../auth/session.guard';
import { RouteRateGuard } from './route-rate.guard';
import { routeQuerySchema } from './route.schema';
import { RoutesService } from './routes.service';

@Controller('trips/:tripId/map')
@UseGuards(SessionGuard, RouteRateGuard)
export class RoutesController {
  constructor(private readonly routes: RoutesService) {}

  @Get('route')
  @Header('Cache-Control', 'private, no-store')
  @Throttle({ default: { limit: 12, ttl: 60_000 } })
  route(
    @Req() request: SessionRequest,
    @Param(
      'tripId',
      new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 }),
    )
    tripId: string,
    @Query() query: unknown,
  ) {
    const parsed = routeQuerySchema.safeParse(query);
    if (!parsed.success)
      throw new BadRequestException(
        'Проверьте способ передвижения и обновите путешествие',
      );
    return this.routes.get(request.session.user.id, tripId, parsed.data);
  }
}
