import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../database/prisma.service';
import { Prisma } from '../generated/prisma/client';
import { TripTransactionService } from './trip-transaction.service';
import { tripAccessWhere } from './trip-access';
import { itinerarySelect, presentItinerary } from './itinerary.presenter';
import type { ActivityInput, ItineraryOrderInput } from './itinerary.schema';

@Injectable()
export class ItineraryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly transactions: TripTransactionService,
  ) {}

  get(ownerId: string, tripId: string) {
    return this.transactions.execute(async () => {
      const trip = await this.prisma.trip.findFirst({
        where: { id: tripId, ...tripAccessWhere(ownerId) },
        select: itinerarySelect,
      });
      if (!trip) throw new NotFoundException('Путешествие не найдено');
      return presentItinerary(trip, ownerId);
    });
  }

  private async snapshot(
    database: Prisma.TransactionClient,
    tripId: string,
    userId: string,
  ) {
    return presentItinerary(
      await database.trip.findUniqueOrThrow({
        where: { id: tripId },
        select: itinerarySelect,
      }),
      userId,
    );
  }

  private async date(
    database: Prisma.TransactionClient,
    tripId: string,
    value: string,
  ) {
    const date = new Date(`${value}T00:00:00.000Z`);
    const trip = await database.trip.findUniqueOrThrow({
      where: { id: tripId },
      select: { startDate: true, endDate: true },
    });
    if (date < trip.startDate || date > trip.endDate)
      throw new BadRequestException('Выберите день в пределах путешествия');
    return date;
  }

  private async lastPosition(
    database: Prisma.TransactionClient,
    tripId: string,
    date: Date,
  ) {
    const last = await database.activity.aggregate({
      where: { tripId, date },
      _max: { position: true },
    });
    return (last._max.position ?? -1) + 1;
  }

  create(ownerId: string, tripId: string, input: ActivityInput) {
    return this.transactions.change(
      ownerId,
      tripId,
      input.updatedAt,
      async (database) => {
        const date = await this.date(database, tripId, input.date);
        if ((await database.activity.count({ where: { tripId } })) >= 500)
          throw new BadRequestException(
            'Можно добавить до 500 мероприятий в путешествие',
          );
        await database.activity.create({
          data: {
            tripId,
            title: input.title,
            date,
            startTime: input.startTime,
            durationMinutes: input.durationMinutes,
            notes: input.notes,
            position: await this.lastPosition(database, tripId, date),
          },
        });
        return this.snapshot(database, tripId, ownerId);
      },
    );
  }

  update(ownerId: string, tripId: string, id: string, input: ActivityInput) {
    return this.transactions.change(
      ownerId,
      tripId,
      input.updatedAt,
      async (database) => {
        const activity = await database.activity.findFirst({
          where: { id, tripId },
          select: { date: true, position: true },
        });
        if (!activity) throw new NotFoundException('Мероприятие не найдено');
        const date = await this.date(database, tripId, input.date);
        await database.activity.update({
          where: { id },
          data: {
            title: input.title,
            date,
            startTime: input.startTime,
            durationMinutes: input.durationMinutes,
            notes: input.notes,
            position:
              date.getTime() === activity.date.getTime()
                ? activity.position
                : await this.lastPosition(database, tripId, date),
          },
        });
        return this.snapshot(database, tripId, ownerId);
      },
    );
  }

  remove(ownerId: string, tripId: string, id: string, updatedAt: string) {
    return this.transactions.change(
      ownerId,
      tripId,
      updatedAt,
      async (database) => {
        const result = await database.activity.deleteMany({
          where: { id, tripId },
        });
        if (result.count !== 1)
          throw new NotFoundException('Мероприятие не найдено');
        return this.snapshot(database, tripId, ownerId);
      },
    );
  }

  reorder(ownerId: string, tripId: string, input: ItineraryOrderInput) {
    return this.transactions.change(
      ownerId,
      tripId,
      input.updatedAt,
      async (database, updatedAt) => {
        const trip = await database.trip.findUniqueOrThrow({
          where: { id: tripId },
          select: {
            startDate: true,
            endDate: true,
            activities: { select: { id: true } },
          },
        });
        const ids = new Set(trip.activities.map((activity) => activity.id));
        if (
          ids.size !== input.activities.length ||
          input.activities.some((activity) => !ids.has(activity.id))
        )
          throw new BadRequestException(
            'Передайте все мероприятия текущего плана без повторений',
          );
        const positions = new Map<string, number>();
        const rows = input.activities.map((activity, index) => {
          const date = new Date(`${activity.date}T00:00:00.000Z`);
          if (date < trip.startDate || date > trip.endDate)
            throw new BadRequestException(
              'Выберите день в пределах путешествия',
            );
          const position = positions.get(activity.date) ?? 0;
          positions.set(activity.date, position + 1);
          return Prisma.sql`(${activity.id}::uuid, ${activity.date}::date, ${position}::integer, ${-index - 1}::integer)`;
        });
        if (rows.length) {
          const values = Prisma.join(rows);
          await database.$executeRaw`
          UPDATE activities AS activity SET position = ordering.temporary
          FROM (VALUES ${values}) AS ordering(id, date, position, temporary)
          WHERE activity.id = ordering.id AND activity.trip_id = ${tripId}::uuid
        `;
          await database.$executeRaw`
          UPDATE activities AS activity
          SET date = ordering.date, position = ordering.position, updated_at = ${updatedAt}
          FROM (VALUES ${values}) AS ordering(id, date, position, temporary)
          WHERE activity.id = ordering.id AND activity.trip_id = ${tripId}::uuid
        `;
        }
        return this.snapshot(database, tripId, ownerId);
      },
    );
  }
}
