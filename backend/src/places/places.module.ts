import { CitiesModule } from '../cities/cities.module';
import { DestinationsService } from './destinations.service';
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
import { MapsModule } from '../maps/maps.module';
import { PlaceArticlesService } from './place-articles.service';
import {
  PlaceHighlightsController,
  PlacePagesController,
} from './place-pages.controller';
import { TripCoverController } from './trip-cover.controller';
import { DestinationsController } from './destinations.controller';

@Module({
  imports: [
    AuthModule,
    CitiesModule,
    DatabaseModule,
    TripsModule,
    MapsModule,
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 30 }]),
  ],
  controllers: [
    DestinationsController,
    PlacesController,
    PlaceHighlightsController,
    PlacePagesController,
    TripCoverController,
  ],
  providers: [
    PlaceProviderService,
    DestinationsService,
    PlacesRateGuard,
    PlacesService,
    WikiService,
    PlaceArticlesService,
  ],
})
export class PlacesModule {}
