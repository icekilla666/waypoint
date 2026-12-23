import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { CityPhotosService } from '../cities/city-photos.service';
import { expenseTotals } from '../expenses/expense-totals';
import { overviewSelect, presentOverview } from './trip-overview.presenter';
import { PrismaService } from '../database/prisma.service';
import { Prisma } from '../generated/prisma/client';
import {
  presentCover,
  presentTrip,
  tripCoverSelect,
  tripSelect,
  type TripWithCover,
} from './trip.presenter';
import type { TripInput, TripListInput, TripUpdateInput } from './trip.schema';
import { TripTransactionService } from './trip-transaction.service';
import { tripAccessWhere } from './trip-access';

@Injectable()
export class TripsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly photos: CityPhotosService,
    private readonly transactions: TripTransactionService,
  ) {}

  create(ownerId: string, input: TripInput) {
    return this.transactions.execute(() =>
      this.prisma.$transaction(async (database) => {
        const count = await database.city.count({
          where: { id: { in: input.cityIds } },
        });
        if (count !== input.cityIds.length)
          throw new BadRequestException(
            'Выберите города из результатов поиска',
          );
        const trip = await database.trip.create({
          data: {
            ownerId,
            title: input.title,
            startDate: new Date(`${input.startDate}T00:00:00.000Z`),
            endDate: new Date(`${input.endDate}T00:00:00.000Z`),
            currency: input.currency,
            budget:
              input.budget === null ? null : new Prisma.Decimal(input.budget),
            cities: {
              create: input.cityIds.map((cityId, position) => ({
                cityId,
                position,
              })),
            },
          },
          select: tripSelect,
        });
        return presentTrip(trip, ownerId);
      }),
    );
  }

  private async refreshCovers(trips: TripWithCover[]) {
    const ids = new Set<string>();
    for (const trip of trips) {
      const first = trip.cities[0]?.city;
      if (first && !presentCover(trip)) ids.add(first.id);
    }
    if (!ids.size) return false;
    return (await this.photos.refresh({ id: { in: [...ids] } })) > 0;
  }

  list(userId: string, { page, status, date }: TripListInput) {
    return this.transactions.execute(async () => {
      const pageSize = 12;
      const where = tripAccessWhere(userId);
      let orderBy: Prisma.TripOrderByWithRelationInput = { createdAt: 'desc' };
      if (date) {
        const today = new Date(date);
        if (status === 'active') {
          where.startDate = { lte: today };
          where.endDate = { gte: today };
          orderBy = { endDate: 'asc' };
        } else if (status === 'upcoming') {
          where.startDate = { gt: today };
          orderBy = { startDate: 'asc' };
        } else if (status === 'past') {
          where.endDate = { lt: today };
          orderBy = { endDate: 'desc' };
        }
      }
      const load = () =>
        this.prisma.$transaction([
          this.prisma.trip.findMany({
            where,
            select: { ...tripSelect, ...tripCoverSelect },
            orderBy: [orderBy, { id: 'desc' }],
            skip: (page - 1) * pageSize,
            take: pageSize,
          }),
          this.prisma.trip.count({ where }),
        ]);
      let [trips, total] = await load();
      if (date && (await this.refreshCovers(trips)))
        [trips, total] = await load();
      return {
        items: trips.map((trip) => ({
          ...presentTrip(trip, userId),
          image: presentCover(trip),
          memberCount: trip.members.length + 1,
        })),
        total,
        page,
        pageSize,
      };
    });
  }

  upcoming(userId: string, date: string) {
    return this.transactions.execute(async () => {
      const load = () =>
        this.prisma.trip.findMany({
          where: {
            ...tripAccessWhere(userId),
            endDate: { gte: new Date(date) },
          },
          orderBy: [{ startDate: 'asc' }, { id: 'asc' }],
          take: 2,
          select: {
            id: true,
            title: true,
            startDate: true,
            endDate: true,
            updatedAt: true,
            ...tripCoverSelect,
          },
        });
      let trips = await load();
      if (await this.refreshCovers(trips)) trips = await load();
      return trips.map((trip) => ({
        id: trip.id,
        title: trip.title,
        updatedAt: trip.updatedAt,
        startDate: trip.startDate.toISOString().slice(0, 10),
        endDate: trip.endDate.toISOString().slice(0, 10),
        image: presentCover(trip),
      }));
    });
  }

  overview(userId: string, id: string) {
    return this.transactions.execute(async () => {
      const load = () =>
        this.prisma.$transaction(
          async (database) => {
            const trip = await database.trip.findFirst({
              where: { id, ...tripAccessWhere(userId) },
              select: overviewSelect,
            });
            if (!trip) throw new NotFoundException('Путешествие не найдено');
            return { trip, expenses: await expenseTotals(database, trip) };
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
        );
      let data = await load();
      if (await this.refreshCovers([data.trip])) data = await load();
      return { ...presentOverview(data.trip, userId), expenses: data.expenses };
    });
  }

  get(ownerId: string, id: string) {
    return this.transactions.execute(async () => {
      const trip = await this.prisma.trip.findFirst({
        where: { id, ...tripAccessWhere(ownerId) },
        select: tripSelect,
      });
      if (!trip) throw new NotFoundException('Путешествие не найдено');
      return presentTrip(trip, ownerId);
    });
  }

  update(ownerId: string, id: string, input: TripUpdateInput) {
    return this.transactions.change(
      ownerId,
      id,
      input.updatedAt,
      async (database, updatedAt) => {
        const current = await database.trip.findUniqueOrThrow({
          where: { id },
          select: { currency: true },
        });
        if (
          current.currency !== input.currency &&
          (await database.expense.count({ where: { tripId: id } }))
        )
          throw new ConflictException({
            code: 'EXPENSE_CURRENCY_LOCKED',
            message: 'Валюту нельзя изменить, пока в путешествии есть расходы',
          });
        const startDate = new Date(`${input.startDate}T00:00:00.000Z`);
        const endDate = new Date(`${input.endDate}T00:00:00.000Z`);
        const outside = await database.activity.count({
          where: {
            tripId: id,
            OR: [{ date: { lt: startDate } }, { date: { gt: endDate } }],
          },
        });
        if (outside)
          throw new ConflictException({
            code: 'ACTIVITIES_OUTSIDE_DATES',
            message:
              'Сначала перенесите или удалите мероприятия за пределами выбранных дат',
          });
        const count = await database.city.count({
          where: { id: { in: input.cityIds } },
        });
        if (count !== input.cityIds.length)
          throw new BadRequestException(
            'Выберите города из результатов поиска',
          );
        await database.trip.update({
          where: { id },
          data: {
            title: input.title,
            startDate,
            endDate,
            currency: input.currency,
            budget:
              input.budget === null ? null : new Prisma.Decimal(input.budget),
            updatedAt,
          },
        });
        await database.tripCity.deleteMany({ where: { tripId: id } });
        await database.tripCity.createMany({
          data: input.cityIds.map((cityId, position) => ({
            tripId: id,
            cityId,
            position,
          })),
        });
        const trip = await database.trip.findUniqueOrThrow({
          where: { id },
          select: tripSelect,
        });
        return presentTrip(trip, ownerId);
      },
    );
  }

  remove(ownerId: string, id: string, updatedAt: string) {
    return this.transactions.change(
      ownerId,
      id,
      updatedAt,
      async (database) => {
        await database.trip.delete({ where: { id } });
      },
      true,
    );
  }
}
