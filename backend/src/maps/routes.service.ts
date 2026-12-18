import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { Environment } from '../config/environment';
import { PrismaService } from '../database/prisma.service';
import { GeoapifyRateService } from '../geoapify/geoapify-rate.service';
import { readGeoapifyResponse } from '../geoapify/read-response';
import { tripAccessWhere } from '../trips/trip-access';
import { TripTransactionService } from '../trips/trip-transaction.service';
import {
  providerRouteSchema,
  type RouteData,
  type RouteQuery,
} from './route.schema';

type RouteCity = { id: string; latitude: number; longitude: number };

@Injectable()
export class RoutesService {
  private readonly cache = new Map<
    string,
    { data: RouteData; expiresAt: number; bytes: number }
  >();
  private readonly pending = new Map<string, Promise<RouteData>>();
  private cacheBytes = 0;

  constructor(
    private readonly config: ConfigService<Environment, true>,
    private readonly prisma: PrismaService,
    private readonly transactions: TripTransactionService,
    private readonly rate: GeoapifyRateService,
  ) {}

  async get(userId: string, tripId: string, query: RouteQuery) {
    const cities = await this.cities(userId, tripId, query.updatedAt);
    if (cities.length < 2)
      throw new BadRequestException({
        code: 'ROUTE_TOO_FEW_CITIES',
        message: 'Для маршрута нужны хотя бы два города',
      });
    const key = this.key(cities, query.mode);
    const data = await this.route(key, cities, query.mode);
    const current = await this.cities(userId, tripId, query.updatedAt);
    if (this.key(current, query.mode) !== key)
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

  private key(cities: RouteCity[], mode: RouteQuery['mode']) {
    return `${mode}:${cities.map((city) => `${city.latitude},${city.longitude}`).join('|')}`;
  }

  private async route(
    key: string,
    cities: RouteCity[],
    mode: RouteQuery['mode'],
  ) {
    const cached = this.cache.get(key);
    if (cached) {
      this.cache.delete(key);
      if (cached.expiresAt > Date.now()) {
        this.cache.set(key, cached);
        return cached.data;
      }
      this.cacheBytes -= cached.bytes;
    }
    const pending = this.pending.get(key);
    if (pending) return pending;
    if (this.pending.size >= 16)
      throw new HttpException(
        'Сервис маршрутов занят, попробуйте позже',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    const request = this.load(cities, mode)
      .then((data) => {
        const bytes = Buffer.byteLength(JSON.stringify(data));
        while (
          this.cache.size >= 32 ||
          this.cacheBytes + bytes > 16 * 1024 * 1024
        ) {
          const oldest = this.cache.keys().next().value;
          if (oldest === undefined) break;
          this.cacheBytes -= this.cache.get(oldest)!.bytes;
          this.cache.delete(oldest);
        }
        this.cache.set(key, {
          data,
          bytes,
          expiresAt: Date.now() + 15 * 60_000,
        });
        this.cacheBytes += bytes;
        return data;
      })
      .finally(() => this.pending.delete(key));
    this.pending.set(key, request);
    return request;
  }

  private async load(
    cities: RouteCity[],
    mode: RouteQuery['mode'],
  ): Promise<RouteData> {
    const apiKey = this.config.get('GEOAPIFY_API_KEY', { infer: true });
    if (!apiKey)
      throw new ServiceUnavailableException('Маршруты временно недоступны');
    await this.rate.wait();
    const url = new URL('https://api.geoapify.com/v1/routing');
    url.searchParams.set('apiKey', apiKey);
    url.searchParams.set(
      'waypoints',
      cities.map((city) => `${city.latitude},${city.longitude}`).join('|'),
    );
    url.searchParams.set('mode', mode);
    url.searchParams.set('units', 'metric');
    let response: Response;
    try {
      response = await fetch(url, {
        signal: AbortSignal.timeout(10_000),
        redirect: 'error',
      });
    } catch {
      throw new ServiceUnavailableException(
        'Не удалось связаться с сервисом маршрутов',
      );
    }
    if (response.status === 429) {
      await response.body?.cancel();
      throw new HttpException(
        'Слишком много запросов маршрута, попробуйте позже',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    let raw: unknown;
    try {
      raw = JSON.parse(
        (await readGeoapifyResponse(response, 5 * 1024 * 1024)).toString(),
      );
    } catch {
      throw new ServiceUnavailableException('Не удалось получить маршрут');
    }
    if (!response.ok) {
      const message =
        typeof raw === 'object' && raw !== null && 'message' in raw
          ? raw.message
          : null;
      if (
        response.status === 400 &&
        typeof message === 'string' &&
        /(?:route.*not found|no route|cannot find.*route)/i.test(message)
      )
        this.notFound();
      throw new ServiceUnavailableException(
        'Сервис маршрутов временно недоступен',
      );
    }
    const parsed = providerRouteSchema.safeParse(raw);
    if (!parsed.success)
      throw new ServiceUnavailableException(
        'Сервис вернул некорректный маршрут',
      );
    const route = parsed.data.features[0];
    if (!route) this.notFound();
    const { properties, geometry } = route;
    const pointCount =
      geometry.type === 'LineString'
        ? geometry.coordinates.length
        : geometry.coordinates.reduce((count, line) => count + line.length, 0);
    if (
      properties.mode !== mode ||
      properties.legs.length !== cities.length - 1 ||
      pointCount > 100_000
    )
      throw new ServiceUnavailableException(
        'Сервис вернул некорректный маршрут',
      );
    return {
      geometry,
      distanceMeters: properties.distance,
      durationSeconds: properties.time,
      legs: properties.legs.map((leg) => ({
        distanceMeters: leg.distance,
        durationSeconds: leg.time,
      })),
    };
  }

  private notFound(): never {
    throw new NotFoundException({
      code: 'ROUTE_NOT_FOUND',
      message:
        'Маршрут между выбранными городами не найден, попробуйте другой способ передвижения',
    });
  }
}
