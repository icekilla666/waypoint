import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../database/database.module';
import { GeoapifyModule } from '../geoapify/geoapify.module';
import { TripsModule } from '../trips/trips.module';
import { MapTilesService } from './map-tiles.service';
import { MapsController } from './maps.controller';

@Module({
  imports: [AuthModule, DatabaseModule, GeoapifyModule, TripsModule],
  controllers: [MapsController],
  providers: [MapTilesService],
})
export class MapsModule {}
