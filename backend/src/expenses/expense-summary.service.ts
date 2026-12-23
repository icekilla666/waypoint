import { Injectable, NotFoundException } from '@nestjs/common';

import { expenseTotals } from './expense-totals';
import { PrismaService } from '../database/prisma.service';
import { Prisma } from '../generated/prisma/client';
import { TripTransactionService } from '../trips/trip-transaction.service';
import {
  tripAccessSelect,
  tripAccessWhere,
  tripRole,
} from '../trips/trip-access';

@Injectable()
export class ExpenseSummaryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly transactions: TripTransactionService,
  ) {}

  get(ownerId: string, tripId: string) {
    return this.transactions.execute(() =>
      this.prisma.$transaction(
        async (database) => {
          const trip = await database.trip.findFirst({
            where: { id: tripId, ...tripAccessWhere(ownerId) },
            select: {
              ...tripAccessSelect,
              id: true,
              title: true,
              currency: true,
              budget: true,
              updatedAt: true,
            },
          });
          if (!trip) throw new NotFoundException('Путешествие не найдено');
          return {
            id: trip.id,
            title: trip.title,
            currency: trip.currency,
            updatedAt: trip.updatedAt,
            role: tripRole(trip, ownerId),
            budget: trip.budget?.toFixed(2) ?? null,
            ...(await expenseTotals(database, trip)),
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
      ),
    );
  }
}
