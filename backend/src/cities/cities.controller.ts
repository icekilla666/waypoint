import {
  BadRequestException,
  Controller,
  Get,
  Header,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';

import { SessionGuard } from '../auth/session.guard';
import { CitiesService } from './cities.service';
import { CityRateGuard } from './city-rate.guard';
import { cityQuerySchema } from './city.schema';

@Controller('cities')
@UseGuards(SessionGuard, CityRateGuard)
export class CitiesController {
  constructor(private readonly cities: CitiesService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  search(@Query() query: unknown) {
    const parsed = cityQuerySchema.safeParse(query);
    if (!parsed.success)
      throw new BadRequestException(
        'Введите название города от 2 до 100 символов',
      );
    return this.cities.search(parsed.data.query);
  }
}
