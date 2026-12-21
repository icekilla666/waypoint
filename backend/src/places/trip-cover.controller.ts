import {
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Req,
  UseGuards,
} from '@nestjs/common';
import { SessionGuard, type SessionRequest } from '../auth/session.guard';
import { PlacesRateGuard } from './places-rate.guard';
import { PlacesService } from './places.service';

@Controller('trips')
@UseGuards(SessionGuard, PlacesRateGuard)
export class TripCoverController {
  constructor(private readonly places: PlacesService) {}

  @Get(':id/cover')
  @Header('Cache-Control', 'private, no-store')
  cover(
    @Req() request: SessionRequest,
    @Param('id', new ParseUUIDPipe({ version: '4', errorHttpStatusCode: 404 }))
    id: string,
  ) {
    return this.places.cover(request.session.user.id, id);
  }
}
