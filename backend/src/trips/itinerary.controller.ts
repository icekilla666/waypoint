import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { SameOriginGuard } from '../auth/same-origin.guard';
import { SessionGuard, type SessionRequest } from '../auth/session.guard';
import {
  activityDeleteSchema,
  activitySchema,
  itineraryOrderSchema,
} from './itinerary.schema';
import { ItineraryService } from './itinerary.service';

@Controller('trips/:tripId/itinerary')
@UseGuards(SessionGuard, SameOriginGuard)
export class ItineraryController {
  constructor(private readonly itinerary: ItineraryService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  get(
    @Req() request: SessionRequest,
    @Param(
      'tripId',
      new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 }),
    )
    tripId: string,
  ) {
    return this.itinerary.get(request.session.user.id, tripId);
  }

  @Post('activities')
  @Header('Cache-Control', 'no-store')
  create(
    @Req() request: SessionRequest,
    @Param(
      'tripId',
      new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 }),
    )
    tripId: string,
    @Body() body: unknown,
  ) {
    const parsed = activitySchema.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException(
        'Проверьте название, дату, время и длительность мероприятия',
      );
    return this.itinerary.create(request.session.user.id, tripId, parsed.data);
  }

  @Patch('activities/:id')
  @Header('Cache-Control', 'no-store')
  update(
    @Req() request: SessionRequest,
    @Param(
      'tripId',
      new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 }),
    )
    tripId: string,
    @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 }))
    id: string,
    @Body() body: unknown,
  ) {
    const parsed = activitySchema.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException(
        'Проверьте название, дату, время и длительность мероприятия',
      );
    return this.itinerary.update(
      request.session.user.id,
      tripId,
      id,
      parsed.data,
    );
  }

  @Delete('activities/:id')
  @Header('Cache-Control', 'no-store')
  remove(
    @Req() request: SessionRequest,
    @Param(
      'tripId',
      new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 }),
    )
    tripId: string,
    @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 }))
    id: string,
    @Body() body: unknown,
  ) {
    const parsed = activityDeleteSchema.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException(
        'Обновите план перед удалением мероприятия',
      );
    return this.itinerary.remove(
      request.session.user.id,
      tripId,
      id,
      parsed.data.updatedAt,
    );
  }

  @Patch('order')
  @Header('Cache-Control', 'no-store')
  reorder(
    @Req() request: SessionRequest,
    @Param(
      'tripId',
      new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 }),
    )
    tripId: string,
    @Body() body: unknown,
  ) {
    const parsed = itineraryOrderSchema.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException('Проверьте порядок и даты мероприятий');
    return this.itinerary.reorder(request.session.user.id, tripId, parsed.data);
  }
}
