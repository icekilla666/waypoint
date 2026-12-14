import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';

import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../database/database.module';
import { CitiesController } from './cities.controller';
import { CitiesService } from './cities.service';
import { CityRateGuard } from './city-rate.guard';

@Module({
  imports: [
    AuthModule,
    DatabaseModule,
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 30 }]),
  ],
  controllers: [CitiesController],
  providers: [CitiesService, CityRateGuard],
})
export class CitiesModule {}
