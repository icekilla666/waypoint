import { Module } from '@nestjs/common';

import { CitiesModule } from '../cities/cities.module';
import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../database/database.module';
import { TripsController } from './trips.controller';
import { TripsService } from './trips.service';
import { TripTransactionService } from './trip-transaction.service';
import { ItineraryController } from './itinerary.controller';
import { ItineraryService } from './itinerary.service';

@Module({
  imports: [AuthModule, DatabaseModule, CitiesModule],
  controllers: [TripsController, ItineraryController],
  providers: [TripsService, TripTransactionService, ItineraryService],
  exports: [TripTransactionService],
})
export class TripsModule {}
