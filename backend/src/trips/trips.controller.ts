import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';

import { SameOriginGuard } from '../auth/same-origin.guard';
import { z } from 'zod';
import { SessionGuard, type SessionRequest } from '../auth/session.guard';
import {
  tripDeleteSchema,
  tripListSchema,
  tripSchema,
  tripUpdateSchema,
} from './trip.schema';
import { TripsService } from './trips.service';

@Controller('trips')
@UseGuards(SessionGuard, SameOriginGuard)
export class TripsController {
  constructor(private readonly trips: TripsService) {}

  @Post()
  @Header('Cache-Control', 'no-store')
  create(@Req() request: SessionRequest, @Body() body: unknown) {
    const parsed = tripSchema.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException({
        message: 'Проверьте данные путешествия',
        fieldErrors: parsed.error.flatten().fieldErrors,
      });
    return this.trips.create(request.session.user.id, parsed.data);
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  list(@Req() request: SessionRequest, @Query() query: unknown) {
    const parsed = tripListSchema.safeParse(query);
    if (!parsed.success)
      throw new BadRequestException('Проверьте фильтр и номер страницы');
    return this.trips.list(request.session.user.id, parsed.data);
  }

  @Get('upcoming')
  @Header('Cache-Control', 'private, no-store')
  upcoming(@Req() request: SessionRequest, @Query('date') date: unknown) {
    const parsed = z.iso.date().safeParse(date);
    if (!parsed.success) throw new BadRequestException('Проверьте дату');
    return this.trips.upcoming(request.session.user.id, parsed.data);
  }

  @Get(':id/overview')
  @Header('Cache-Control', 'private, no-store')
  overview(
    @Req() request: SessionRequest,
    @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 }))
    id: string,
  ) {
    return this.trips.overview(request.session.user.id, id);
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  get(
    @Req() request: SessionRequest,
    @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 }))
    id: string,
  ) {
    return this.trips.get(request.session.user.id, id);
  }

  @Patch(':id')
  @Header('Cache-Control', 'no-store')
  update(
    @Req() request: SessionRequest,
    @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 }))
    id: string,
    @Body() body: unknown,
  ) {
    const parsed = tripUpdateSchema.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException({
        message: 'Проверьте данные путешествия',
        fieldErrors: parsed.error.flatten().fieldErrors,
      });
    return this.trips.update(request.session.user.id, id, parsed.data);
  }

  @Delete(':id')
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  remove(
    @Req() request: SessionRequest,
    @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 }))
    id: string,
    @Body() body: unknown,
  ) {
    const parsed = tripDeleteSchema.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException(
        'Обновите страницу перед удалением путешествия',
      );
    return this.trips.remove(
      request.session.user.id,
      id,
      parsed.data.updatedAt,
    );
  }
}
