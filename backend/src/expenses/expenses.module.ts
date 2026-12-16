import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../database/database.module';
import { TripsModule } from '../trips/trips.module';
import { ExpensesController } from './expenses.controller';
import { ExpensesService } from './expenses.service';
import { ExpenseSummaryService } from './expense-summary.service';

@Module({
  imports: [AuthModule, DatabaseModule, TripsModule],
  controllers: [ExpensesController],
  providers: [ExpensesService, ExpenseSummaryService],
})
export class ExpensesModule {}
