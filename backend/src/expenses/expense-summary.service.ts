import { Injectable, NotFoundException } from '@nestjs/common';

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
          const groups = await database.expense.groupBy({
            by: ['category'],
            where: { tripId },
            orderBy: { category: 'asc' },
            _count: { _all: true, plannedAmount: true, actualAmount: true },
            _sum: { plannedAmount: true, actualAmount: true },
          });
          const categories = groups.map((group) => ({
            category: group.category,
            count: group._count._all,
            plannedKnown: group._count.plannedAmount,
            actualKnown: group._count.actualAmount,
            plannedTotal: group._sum.plannedAmount?.toFixed(2) ?? null,
            actualTotal: group._sum.actualAmount?.toFixed(2) ?? null,
          }));
          const plannedKnown = categories.reduce(
            (total, category) => total + category.plannedKnown,
            0,
          );
          const actualKnown = categories.reduce(
            (total, category) => total + category.actualKnown,
            0,
          );
          const planned = plannedKnown
            ? groups.reduce(
                (total, group) => total.plus(group._sum.plannedAmount ?? 0),
                new Prisma.Decimal(0),
              )
            : null;
          const actual = actualKnown
            ? groups.reduce(
                (total, group) => total.plus(group._sum.actualAmount ?? 0),
                new Prisma.Decimal(0),
              )
            : null;
          return {
            id: trip.id,
            title: trip.title,
            currency: trip.currency,
            updatedAt: trip.updatedAt,
            role: tripRole(trip, ownerId),
            budget: trip.budget?.toFixed(2) ?? null,
            total: categories.reduce(
              (total, category) => total + category.count,
              0,
            ),
            plannedKnown,
            actualKnown,
            plannedTotal: planned?.toFixed(2) ?? null,
            actualTotal: actual?.toFixed(2) ?? null,
            remainingPlanned:
              trip.budget !== null && planned !== null
                ? trip.budget.minus(planned).toFixed(2)
                : null,
            remainingActual:
              trip.budget !== null && actual !== null
                ? trip.budget.minus(actual).toFixed(2)
                : null,
            categories,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
      ),
    );
  }
}
