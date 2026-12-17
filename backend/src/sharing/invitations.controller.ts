import {
  BadRequestException,
  Body,
  Controller,
  Header,
  HttpCode,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { SameOriginGuard } from '../auth/same-origin.guard';
import { SessionGuard, type SessionRequest } from '../auth/session.guard';
import { invitationTokenSchema } from './sharing.schema';
import { SharingService } from './sharing.service';

@Controller('trips/invitations')
@UseGuards(SessionGuard, SameOriginGuard)
export class InvitationsController {
  constructor(private readonly sharing: SharingService) {}

  @Post('preview')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  preview(@Req() request: SessionRequest, @Body() body: unknown) {
    const parsed = invitationTokenSchema.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException('Проверьте ссылку приглашения');
    return this.sharing.preview(parsed.data.token, request.session.user.email);
  }

  @Post('accept')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  accept(@Req() request: SessionRequest, @Body() body: unknown) {
    const parsed = invitationTokenSchema.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException('Проверьте ссылку приглашения');
    return this.sharing.accept(
      parsed.data.token,
      request.session.user.id,
      request.session.user.email,
    );
  }
}
