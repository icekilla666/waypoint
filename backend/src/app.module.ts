import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { AuthModule } from './auth/auth.module';
import { validateEnvironment } from './config/environment';
import { CitiesModule } from './cities/cities.module';
import { TripsModule } from './trips/trips.module';
import { ExpensesModule } from './expenses/expenses.module';
import { SharingModule } from './sharing/sharing.module';
import { MapsModule } from './maps/maps.module';
import { PlacesModule } from './places/places.module';
import { FavoritesModule } from './favorites/favorites.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      ignoreEnvFile: true,
      validate: validateEnvironment,
    }),
    AuthModule,
    CitiesModule,
    TripsModule,
    ExpensesModule,
    SharingModule,
    MapsModule,
    PlacesModule,
    FavoritesModule,
  ],
})
export class AppModule {}
