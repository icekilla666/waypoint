import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../database/database.module';
import { TripsModule } from '../trips/trips.module';
import { PlaceProviderService } from './place-provider.service';
import { PlacesController } from './places.controller';
import { PlacesRateGuard } from './places-rate.guard';
import { PlacesService } from './places.service';
import { WikiService } from './wiki.service';

@Module({
  imports: [
    AuthModule,
    DatabaseModule,
    TripsModule,
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 30 }]),
  ],
  controllers: [PlacesController],
  providers: [
    PlaceProviderService,
    PlacesRateGuard,
    PlacesService,
    WikiService,
  ],
})
export class PlacesModule {}
