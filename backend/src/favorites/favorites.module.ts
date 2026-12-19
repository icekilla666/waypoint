import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../database/database.module';
import { TripsModule } from '../trips/trips.module';
import { FavoritesController } from './favorites.controller';
import { FavoritesRateGuard } from './favorites-rate.guard';
import { FavoritesService } from './favorites.service';

@Module({
  imports: [
    AuthModule,
    DatabaseModule,
    TripsModule,
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }]),
  ],
  controllers: [FavoritesController],
  providers: [FavoritesService, FavoritesRateGuard],
})
export class FavoritesModule {}
