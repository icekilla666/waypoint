import {
  BadRequestException,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { SessionGuard } from '../auth/session.guard';
import { MapTilesService } from '../maps/map-tiles.service';
import { tileSchema } from '../maps/map.schema';
import { PlaceArticlesService } from './place-articles.service';
import { presentPlace } from './place.presenter';
import { PlacesService } from './places.service';
import { PlacesRateGuard } from './places-rate.guard';
import { ThrottlerGuard } from '@nestjs/throttler';

@Controller('places')
export class PlaceHighlightsController {
  constructor(private readonly places: PlacesService) {}

  @Get()
  @UseGuards(ThrottlerGuard)
  @Header('Cache-Control', 'public, max-age=300')
  highlights() {
    return this.places.highlights();
  }
}

@Controller('places')
@UseGuards(SessionGuard)
export class PlacePagesController {
  constructor(
    private readonly places: PlacesService,
    private readonly articles: PlaceArticlesService,
    private readonly tiles: MapTilesService,
  ) {}

  @Get(':id')
  @UseGuards(PlacesRateGuard)
  @Header('Cache-Control', 'private, no-store')
  async get(
    @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 }))
    id: string,
  ) {
    const place = await this.places.getSaved(id);
    return { ...presentPlace(place), article: await this.articles.get(place) };
  }

  @Get(':id/tiles/:z/:x/:y')
  @Header('Cache-Control', 'private, no-store')
  async tile(
    @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 }))
    id: string,
    @Param() params: Record<string, string>,
    @Res() response: Response,
  ) {
    const parsed = tileSchema.safeParse({
      z: params.z,
      x: params.x,
      y: params.y,
    });
    if (!parsed.success)
      throw new BadRequestException('Некорректные координаты карты');
    const bytes = await this.tiles.getForPlace(id, parsed.data);
    response.setHeader('Cache-Control', 'private, no-store');
    response.type('image/png').send(bytes);
  }
}
