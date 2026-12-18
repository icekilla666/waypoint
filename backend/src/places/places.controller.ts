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
import {
  placeCitySchema,
  placeSearchSchema,
  providerIdSchema,
} from './place.schema';
import { PlacesService } from './places.service';
import { PlacesRateGuard } from './places-rate.guard';

@Controller('trips/:tripId/places')
@UseGuards(SessionGuard, PlacesRateGuard)
export class PlacesController {
  constructor(private readonly places: PlacesService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  search(
    @Req() request: SessionRequest,
    @Param(
      'tripId',
      new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 }),
    )
    tripId: string,
    @Query() query: unknown,
  ) {
    const parsed = placeSearchSchema.safeParse(query);
    if (!parsed.success)
      throw new BadRequestException(
        'Выберите город, категорию и введите не меньше 3 символов для поиска по названию',
      );
    return this.places.search(request.session.user.id, tripId, parsed.data);
  }

  @Get(':providerId')
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  details(
    @Req() request: SessionRequest,
    @Param(
      'tripId',
      new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 }),
    )
    tripId: string,
    @Param('providerId') providerId: string,
    @Query() query: unknown,
  ) {
    const parsed = placeCitySchema.safeParse(query);
    if (!parsed.success || !providerIdSchema.safeParse(providerId).success)
      throw new BadRequestException('Проверьте выбранное место и город');
    return this.places.details(
      request.session.user.id,
      tripId,
      parsed.data.cityId,
      providerId,
    );
  }
}
