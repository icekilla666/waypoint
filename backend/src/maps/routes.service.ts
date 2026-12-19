import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { tripAccessWhere } from '../trips/trip-access';
import { TripTransactionService } from '../trips/trip-transaction.service';
import type { RouteQuery } from './route.schema';
import { RouteProviderService, routeKey } from './route-provider.service';

@Injectable()
export class RoutesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly transactions: TripTransactionService,
    private readonly provider: RouteProviderService,
  ) {}

  async get(userId: string, tripId: string, query: RouteQuery) {
    const cities = await this.cities(userId, tripId, query.updatedAt);
    if (cities.length < 2)
      throw new BadRequestException({
        code: 'ROUTE_TOO_FEW_CITIES',
        message: 'Для маршрута нужны хотя бы два города',
      });
    const key = routeKey(cities, query.mode);
    const data = await this.provider.get(cities, query.mode);
    const current = await this.cities(userId, tripId, query.updatedAt);
    if (routeKey(current, query.mode) !== key)
      throw new ConflictException(
        'Координаты городов изменились, обновите путешествие',
      );
    return {
      tripId,
      updatedAt: query.updatedAt,
      mode: query.mode,
      geometry: data.geometry,
      distanceMeters: data.distanceMeters,
      durationSeconds: data.durationSeconds,
      legs: data.legs.map((leg, index) => ({
        ...leg,
        fromCityId: cities[index]!.id,
        toCityId: cities[index + 1]!.id,
      })),
    };
  }

  private async cities(userId: string, tripId: string, version: string) {
    return this.transactions.execute(async () => {
      const trip = await this.prisma.trip.findFirst({
        where: { id: tripId, ...tripAccessWhere(userId) },
        select: {
          updatedAt: true,
          cities: {
            orderBy: { position: 'asc' },
            select: {
              city: { select: { id: true, latitude: true, longitude: true } },
            },
          },
        },
      });
      if (!trip) throw new NotFoundException('Путешествие не найдено');
      if (trip.updatedAt.getTime() !== new Date(version).getTime())
        throw new ConflictException(
          'Путешествие изменено, загрузите актуальные данные',
        );
      return trip.cities.map(({ city }) => city);
    });
  }
}
