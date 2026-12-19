import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { SameOriginGuard } from '../auth/same-origin.guard';
import { SessionGuard, type SessionRequest } from '../auth/session.guard';
import { FavoritesRateGuard } from './favorites-rate.guard';
import { favoritePageSchema } from './favorites.schema';
import { FavoritesService } from './favorites.service';

@Controller('favorites')
@UseGuards(SessionGuard, SameOriginGuard, FavoritesRateGuard)
export class FavoritesController {
  constructor(private readonly favorites: FavoritesService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  list(@Req() request: SessionRequest, @Query() query: unknown) {
    const parsed = favoritePageSchema.safeParse(query);
    if (!parsed.success)
      throw new BadRequestException('Укажите корректную страницу избранного');
    return this.favorites.list(request.session.user.id, parsed.data.page);
  }

  @Get(':placeId')
  @Header('Cache-Control', 'no-store')
  status(
    @Req() request: SessionRequest,
    @Param(
      'placeId',
      new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 }),
    )
    placeId: string,
  ) {
    return this.favorites.status(request.session.user.id, placeId);
  }

  @Put(':placeId')
  @Header('Cache-Control', 'no-store')
  save(
    @Req() request: SessionRequest,
    @Param(
      'placeId',
      new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 }),
    )
    placeId: string,
  ) {
    return this.favorites.save(request.session.user.id, placeId);
  }

  @Delete(':placeId')
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  remove(
    @Req() request: SessionRequest,
    @Param(
      'placeId',
      new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 }),
    )
    placeId: string,
  ) {
    return this.favorites.remove(request.session.user.id, placeId);
  }
}
