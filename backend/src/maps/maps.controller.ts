import {
  BadRequestException,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { SessionGuard, type SessionRequest } from '../auth/session.guard';
import { tileSchema } from './map.schema';
import { MapTilesService } from './map-tiles.service';

@Controller('trips/:tripId/map')
@UseGuards(SessionGuard)
export class MapsController {
  constructor(private readonly tiles: MapTilesService) {}

  @Get('tiles/:z/:x/:y')
  @Header('Cache-Control', 'private, no-store')
  async tile(
    @Req() request: SessionRequest,
    @Param(
      'tripId',
      new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 }),
    )
    tripId: string,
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
    const bytes = await this.tiles.get(
      request.session.user.id,
      tripId,
      parsed.data,
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.type('image/png').send(bytes);
  }
}
