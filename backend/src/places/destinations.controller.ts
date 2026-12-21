import {
  BadRequestException,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { SessionGuard } from '../auth/session.guard';
import { placeSearchSchema, providerIdSchema } from './place.schema';
import { PlacesRateGuard } from './places-rate.guard';
import { PlacesService } from './places.service';

const filters = z.strictObject({
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  country: z.string().trim().min(1).max(200).optional(),
});
const cityId = new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 });

@Controller('destinations')
@UseGuards(SessionGuard, PlacesRateGuard)
export class DestinationsController {
  constructor(private readonly places: PlacesService) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  list(@Query() query: unknown) {
    const parsed = filters.safeParse(query);
    if (!parsed.success) throw new BadRequestException('Проверьте фильтры');
    return this.places.destinations(parsed.data.page, parsed.data.country);
  }

  @Get(':id')
  @Header('Cache-Control', 'private, no-store')
  city(@Param('id', cityId) id: string) {
    return this.places.destination(id);
  }

  @Get(':id/cover')
  @Header('Cache-Control', 'private, no-store')
  cover(@Param('id', cityId) id: string) {
    return this.places.destinationCover(id);
  }

  @Get(':id/places')
  @Header('Cache-Control', 'private, no-store')
  search(
    @Param('id', cityId) id: string,
    @Query() query: Record<string, unknown>,
  ) {
    const parsed = placeSearchSchema.omit({ cityId: true }).safeParse(query);
    if (!parsed.success)
      throw new BadRequestException('Проверьте категорию и название места');
    return this.places.explore({ ...parsed.data, cityId: id });
  }

  @Get(':id/places/:providerId')
  @Header('Cache-Control', 'private, no-store')
  place(
    @Param('id', cityId) id: string,
    @Param('providerId') providerId: string,
  ) {
    if (!providerIdSchema.safeParse(providerId).success)
      throw new BadRequestException('Проверьте выбранное место');
    return this.places.destinationPlace(id, providerId);
  }
}
