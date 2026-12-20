import {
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
import { readResponse } from '../common/read-response';
import { tripAccessWhere } from '../trips/trip-access';
import { TripTransactionService } from '../trips/trip-transaction.service';
import type { TileCoordinates } from './map.schema';

@Injectable()
export class MapTilesService {
  private readonly cache = new Map<
    string,
    { bytes: Buffer; expiresAt: number }
  >();
  private readonly pending = new Map<string, Promise<Buffer>>();
  private cacheBytes = 0;

  constructor(
    private readonly config: ConfigService<Environment, true>,
    private readonly prisma: PrismaService,
    private readonly transactions: TripTransactionService,
    private readonly rate: GeoapifyRateService,
  ) {}

  async get(userId: string, tripId: string, coordinates: TileCoordinates) {
    await this.transactions.execute(async () => {
      const trip = await this.prisma.trip.findFirst({
        where: { id: tripId, ...tripAccessWhere(userId) },
        select: { id: true },
      });
      if (!trip) throw new NotFoundException('Путешествие не найдено');
    });
    return this.tile(coordinates);
  }

  async getForPlace(placeId: string, coordinates: TileCoordinates) {
    const place = await this.transactions.execute(() =>
      this.prisma.place.findUnique({
        where: { id: placeId },
        select: { id: true },
      }),
    );
    if (!place) throw new NotFoundException('Место не найдено');
    return this.tile(coordinates);
  }

  private async tile(coordinates: TileCoordinates) {
    const key = `${coordinates.z}/${coordinates.x}/${coordinates.y}`;
    const cached = this.cache.get(key);
    if (cached) {
      this.cache.delete(key);
      if (cached.expiresAt > Date.now()) {
        this.cache.set(key, cached);
        return cached.bytes;
      }
      this.cacheBytes -= cached.bytes.byteLength;
    }
    const pending = this.pending.get(key);
    if (pending) return pending;
    if (this.pending.size >= 64)
      throw new HttpException(
        'Карта загружается, попробуйте позже',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    const request = this.load(coordinates)
      .then((bytes) => {
        while (
          this.cache.size >= 256 ||
          this.cacheBytes + bytes.byteLength > 16 * 1024 * 1024
        ) {
          const oldest = this.cache.keys().next().value;
          if (oldest === undefined) break;
          this.cacheBytes -= this.cache.get(oldest)!.bytes.byteLength;
          this.cache.delete(oldest);
        }
        this.cache.set(key, { bytes, expiresAt: Date.now() + 3600_000 });
        this.cacheBytes += bytes.byteLength;
        return bytes;
      })
      .finally(() => {
        this.pending.delete(key);
      });
    this.pending.set(key, request);
    return request;
  }

  private async load({ z, x, y }: TileCoordinates) {
    const apiKey = this.config.get('GEOAPIFY_API_KEY', { infer: true });
    if (!apiKey)
      throw new ServiceUnavailableException('Карта временно недоступна');
    await this.rate.wait(8000);
    const url = new URL(
      `https://maps.geoapify.com/v1/tile/positron/${z}/${x}/${y}.png`,
    );
    url.searchParams.set('apiKey', apiKey);
    let response: Response;
    try {
      response = await fetch(url, {
        signal: AbortSignal.timeout(10000),
        redirect: 'error',
      });
    } catch {
      throw new ServiceUnavailableException(
        'Не удалось связаться с сервисом карты',
      );
    }
    if (response.status === 429)
      throw new HttpException(
        'Карта временно ограничена, попробуйте позже',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    if (
      !response.ok ||
      response.headers.get('content-type')?.split(';')[0] !== 'image/png'
    ) {
      await response.body?.cancel();
      throw new ServiceUnavailableException('Карта временно недоступна');
    }
    try {
      const bytes = await readResponse(response, 512 * 1024);
      if (
        !bytes
          .subarray(0, 8)
          .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      )
        throw new Error('Неверный формат карты');
      return bytes;
    } catch {
      throw new ServiceUnavailableException('Не удалось загрузить карту');
    }
  }
}
