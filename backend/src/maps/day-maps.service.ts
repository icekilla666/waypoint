import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { TripTransactionService } from '../trips/trip-transaction.service';
import { tripAccessWhere } from '../trips/trip-access';
import { RouteProviderService, routeKey } from './route-provider.service';
import type { RouteQuery } from './route.schema';

@Injectable()
export class DayMapsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly transactions: TripTransactionService,
    private readonly provider: RouteProviderService,
  ) {}

  get(userId: string, tripId: string, date: string) {
    return this.snapshot(userId, tripId, date);
  }

  async route(userId: string, tripId: string, date: string, query: RouteQuery) {
    const day = await this.snapshot(userId, tripId, date, query.updatedAt);
    const stops = this.stops(day.activities);
    if (stops.length < 2)
      throw new BadRequestException({
        code: 'DAY_ROUTE_TOO_FEW_PLACES',
        message: 'Для маршрута нужны хотя бы два мероприятия с координатами',
      });
    if (stops.length > 20)
      throw new BadRequestException({
        code: 'DAY_ROUTE_LIMIT',
        message: 'В одном дневном маршруте можно соединить до 20 мест',
      });
    const data = await this.provider.get(stops, query.mode);
    const current = await this.snapshot(userId, tripId, date, query.updatedAt);
    if (
      routeKey(stops, query.mode) !==
      routeKey(this.stops(current.activities), query.mode)
    )
      throw new ConflictException('Координаты мест изменились, обновите план');
    return {
      tripId,
      date,
      updatedAt: query.updatedAt,
      mode: query.mode,
      stops,
      geometry: data.geometry,
      distanceMeters: data.distanceMeters,
      durationSeconds: data.durationSeconds,
      legs: data.legs.map((leg, index) => ({
        ...leg,
        fromActivityId: stops[index]!.id,
        toActivityId: stops[index + 1]!.id,
      })),
      excludedActivityIds: day.activities
        .filter((activity) => !activity.place)
        .map((activity) => activity.id),
    };
  }

  private stops(
    activities: {
      id: string;
      place: { latitude: number; longitude: number } | null;
    }[],
  ) {
    return activities.flatMap((activity) =>
      activity.place
        ? [
            {
              id: activity.id,
              latitude: activity.place.latitude,
              longitude: activity.place.longitude,
            },
          ]
        : [],
    );
  }

  private snapshot(
    userId: string,
    tripId: string,
    date: string,
    version?: string,
  ) {
    return this.transactions.execute(async () => {
      const value = new Date(`${date}T00:00:00.000Z`);
      const trip = await this.prisma.trip.findFirst({
        where: { id: tripId, ...tripAccessWhere(userId) },
        select: {
          updatedAt: true,
          startDate: true,
          endDate: true,
          activities: {
            where: { date: value },
            orderBy: { position: 'asc' },
            select: {
              id: true,
              title: true,
              position: true,
              startTime: true,
              durationMinutes: true,
              place: {
                select: {
                  id: true,
                  name: true,
                  latitude: true,
                  longitude: true,
                },
              },
            },
          },
        },
      });
      if (!trip) throw new NotFoundException('Путешествие не найдено');
      if (value < trip.startDate || value > trip.endDate)
        throw new BadRequestException('Выберите день в пределах путешествия');
      if (version && trip.updatedAt.getTime() !== new Date(version).getTime())
        throw new ConflictException(
          'План изменён, загрузите актуальные данные',
        );
      return {
        tripId,
        date,
        updatedAt: trip.updatedAt,
        startDate: trip.startDate.toISOString().slice(0, 10),
        endDate: trip.endDate.toISOString().slice(0, 10),
        activities: trip.activities,
      };
    });
  }
}
