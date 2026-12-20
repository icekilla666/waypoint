import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../database/database.module';
import { GeoapifyModule } from '../geoapify/geoapify.module';
import { TripsModule } from '../trips/trips.module';
import { MapTilesService } from './map-tiles.service';
import { MapsController } from './maps.controller';
import { RouteRateGuard } from './route-rate.guard';
import { RoutesController } from './routes.controller';
import { RoutesService } from './routes.service';
import { RouteProviderService } from './route-provider.service';
import { DayMapsController } from './day-maps.controller';
import { DayMapsService } from './day-maps.service';

@Module({
  imports: [
    AuthModule,
    DatabaseModule,
    GeoapifyModule,
    TripsModule,
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 12 }]),
  ],
  controllers: [MapsController, RoutesController, DayMapsController],
  providers: [
    MapTilesService,
    RoutesService,
    RouteRateGuard,
    RouteProviderService,
    DayMapsService,
  ],
  exports: [MapTilesService],
})
export class MapsModule {}
