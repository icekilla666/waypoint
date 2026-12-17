import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { SameOriginGuard } from '../auth/same-origin.guard';
import { SessionGuard, type SessionRequest } from '../auth/session.guard';
import { invitationSchema, invitationVersionSchema } from './sharing.schema';
import { SharingService } from './sharing.service';

@Controller('trips/:tripId/sharing')
@UseGuards(SessionGuard, SameOriginGuard)
export class SharingController {
  constructor(private readonly sharing: SharingService) {}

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
    return this.sharing.get(request.session.user.id, tripId);
  }

  @Post('invitations')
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
    const parsed = invitationSchema.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException('Проверьте email и роль участника');
    return this.sharing.create(
      request.session.user.id,
      request.session.user.email,
      tripId,
      parsed.data,
    );
  }

  @Delete('invitations/:id')
  @Header('Cache-Control', 'no-store')
  revoke(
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
    const parsed = invitationVersionSchema.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException('Обновите список приглашений');
    return this.sharing.revoke(
      request.session.user.id,
      tripId,
      id,
      parsed.data.updatedAt,
    );
  }
}
