import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';

import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../database/database.module';
import { GeoapifyModule } from '../geoapify/geoapify.module';
import { CitiesController } from './cities.controller';
import { CitiesService } from './cities.service';
import { WikiService } from '../places/wiki.service';
import { CityPhotosService } from './city-photos.service';
import { CityRateGuard } from './city-rate.guard';

@Module({
  imports: [
    AuthModule,
    DatabaseModule,
    GeoapifyModule,
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 30 }]),
  ],
  exports: [CitiesService, CityPhotosService, WikiService],
  controllers: [CitiesController],
  providers: [CitiesService, CityRateGuard, WikiService, CityPhotosService],
})
export class CitiesModule {}
