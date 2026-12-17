import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../database/prisma.service';
import { Prisma } from '../generated/prisma/client';
import { TripTransactionService } from '../trips/trip-transaction.service';
import {
  tripAccessSelect,
  tripAccessWhere,
  tripRole,
} from '../trips/trip-access';
import { expenseSelect, presentExpense } from './expense.presenter';
import type { ExpenseInput } from './expense.schema';

@Injectable()
export class ExpensesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly transactions: TripTransactionService,
  ) {}

  list(ownerId: string, tripId: string, page: number) {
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
          const pageSize = 25;
          const items = await database.expense.findMany({
            where: { tripId },
            select: expenseSelect,
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            skip: (page - 1) * pageSize,
            take: pageSize,
          });
          const total = await database.expense.count({ where: { tripId } });
          return {
            id: trip.id,
            title: trip.title,
            currency: trip.currency,
            updatedAt: trip.updatedAt,
            role: tripRole(trip, ownerId),
            budget: trip.budget?.toFixed(2) ?? null,
            items: items.map(presentExpense),
            total,
            page,
            pageSize,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
      ),
    );
  }

  private data(input: ExpenseInput) {
    return {
      title: input.title,
      category: input.category,
      date:
        input.date === null ? null : new Date(`${input.date}T00:00:00.000Z`),
      plannedAmount:
        input.plannedAmount === null
          ? null
          : new Prisma.Decimal(input.plannedAmount),
      actualAmount:
        input.actualAmount === null
          ? null
          : new Prisma.Decimal(input.actualAmount),
      notes: input.notes,
    };
  }

  create(ownerId: string, tripId: string, input: ExpenseInput) {
    return this.transactions.change(
      ownerId,
      tripId,
      input.updatedAt,
      async (database, updatedAt) => {
        if ((await database.expense.count({ where: { tripId } })) >= 1000)
          throw new BadRequestException({
            code: 'EXPENSE_LIMIT',
            message: 'Можно добавить до 1000 расходов в путешествие',
          });
        const expense = await database.expense.create({
          data: { tripId, ...this.data(input) },
          select: { id: true },
        });
        return { id: expense.id, updatedAt };
      },
    );
  }

  update(ownerId: string, tripId: string, id: string, input: ExpenseInput) {
    return this.transactions.change(
      ownerId,
      tripId,
      input.updatedAt,
      async (database, updatedAt) => {
        const result = await database.expense.updateMany({
          where: { id, tripId },
          data: this.data(input),
        });
        if (result.count !== 1) throw new NotFoundException('Расход не найден');
        return { id, updatedAt };
      },
    );
  }

  remove(ownerId: string, tripId: string, id: string, version: string) {
    return this.transactions.change(
      ownerId,
      tripId,
      version,
      async (database, updatedAt) => {
        const result = await database.expense.deleteMany({
          where: { id, tripId },
        });
        if (result.count !== 1) throw new NotFoundException('Расход не найден');
        return { id, updatedAt };
      },
    );
  }
}
