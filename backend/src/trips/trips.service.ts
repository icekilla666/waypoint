import {
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { PrismaService } from '../database/prisma.service';
import { Prisma } from '../generated/prisma/client';
import { presentTrip, tripSelect } from './trip.presenter';
import type { TripInput, TripUpdateInput } from './trip.schema';

@Injectable()
export class TripsService {
  constructor(private readonly prisma: PrismaService) {}

  private async execute<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (error instanceof HttpException) throw error;
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      )
        throw new BadRequestException(
          'Данные путешествия изменились, обновите страницу',
        );
      throw new ServiceUnavailableException(
        'Не удалось загрузить или сохранить путешествие, попробуйте позже',
      );
    }
  }

  create(ownerId: string, input: TripInput) {
    return this.execute(() =>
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
        return presentTrip(trip);
      }),
    );
  }

  list(ownerId: string, page: number) {
    return this.execute(async () => {
      const pageSize = 12;
      const [trips, total] = await this.prisma.$transaction([
        this.prisma.trip.findMany({
          where: { ownerId },
          select: tripSelect,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        this.prisma.trip.count({ where: { ownerId } }),
      ]);
      return { items: trips.map(presentTrip), total, page, pageSize };
    });
  }

  get(ownerId: string, id: string) {
    return this.execute(async () => {
      const trip = await this.prisma.trip.findFirst({
        where: { id, ownerId },
        select: tripSelect,
      });
      if (!trip) throw new NotFoundException('Путешествие не найдено');
      return presentTrip(trip);
    });
  }

  private async checkVersion(
    database: Prisma.TransactionClient,
    ownerId: string,
    id: string,
    updatedAt: string,
  ) {
    const trip = await database.trip.findFirst({
      where: { id, ownerId },
      select: { updatedAt: true },
    });
    if (!trip) throw new NotFoundException('Путешествие не найдено');
    if (trip.updatedAt.getTime() !== new Date(updatedAt).getTime()) {
      throw new ConflictException(
        'Путешествие уже изменено, загрузите актуальные данные',
      );
    }
    return trip.updatedAt;
  }

  update(ownerId: string, id: string, input: TripUpdateInput) {
    return this.execute(() =>
      this.prisma.$transaction(async (database) => {
        const previous = await this.checkVersion(
          database,
          ownerId,
          id,
          input.updatedAt,
        );
        const count = await database.city.count({
          where: { id: { in: input.cityIds } },
        });
        if (count !== input.cityIds.length)
          throw new BadRequestException(
            'Выберите города из результатов поиска',
          );
        const changed = await database.trip.updateMany({
          where: { id, ownerId, updatedAt: previous },
          data: {
            title: input.title,
            startDate: new Date(`${input.startDate}T00:00:00.000Z`),
            endDate: new Date(`${input.endDate}T00:00:00.000Z`),
            currency: input.currency,
            budget:
              input.budget === null ? null : new Prisma.Decimal(input.budget),
            updatedAt: new Date(Math.max(Date.now(), previous.getTime() + 1)),
          },
        });
        if (changed.count !== 1)
          throw new ConflictException(
            'Путешествие уже изменено или удалено, обновите страницу',
          );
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
        return presentTrip(trip);
      }),
    );
  }

  remove(ownerId: string, id: string, updatedAt: string) {
    return this.execute(() =>
      this.prisma.$transaction(async (database) => {
        const previous = await this.checkVersion(
          database,
          ownerId,
          id,
          updatedAt,
        );
        const deleted = await database.trip.deleteMany({
          where: { id, ownerId, updatedAt: previous },
        });
        if (deleted.count !== 1)
          throw new ConflictException(
            'Путешествие уже изменено или удалено, обновите страницу',
          );
      }),
    );
  }
}
