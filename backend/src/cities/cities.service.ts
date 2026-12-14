import {
  HttpException,
  HttpStatus,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { setTimeout } from 'node:timers/promises';

import type { Environment } from '../config/environment';
import { PrismaService } from '../database/prisma.service';
import type { Prisma } from '../generated/prisma/client';
import {
  citySelect,
  providerCitySchema,
  providerResponseSchema,
} from './city.schema';

type CityResult = Prisma.CityGetPayload<{ select: typeof citySelect }>;

@Injectable()
export class CitiesService {
  private readonly cache = new Map<
    string,
    { expiresAt: number; cities: CityResult[] }
  >();
  private readonly pending = new Map<string, Promise<CityResult[]>>();
  private nextRequestAt = 0;

  constructor(
    private readonly config: ConfigService<Environment, true>,
    private readonly prisma: PrismaService,
  ) {}

  async search(query: string) {
    const key = query.trim().replace(/\s+/g, ' ').toLowerCase();
    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > Date.now()) return cached.cities;
    const pending = this.pending.get(key);
    if (pending) return pending;
    const request = this.load(key)
      .then((cities) => {
        if (this.cache.size >= 100) {
          const oldest = this.cache.keys().next().value;
          if (oldest !== undefined) this.cache.delete(oldest);
        }
        this.cache.set(key, { cities, expiresAt: Date.now() + 10 * 60_000 });
        return cities;
      })
      .finally(() => {
        this.pending.delete(key);
      });
    this.pending.set(key, request);
    return request;
  }

  private async load(query: string): Promise<CityResult[]> {
    const apiKey = this.config.get('GEOAPIFY_API_KEY', { infer: true });
    if (!apiKey)
      throw new ServiceUnavailableException(
        'Поиск городов временно недоступен',
      );
    const wait = Math.max(0, this.nextRequestAt - Date.now());
    if (wait > 2_000)
      throw new HttpException(
        'Поиск занят, попробуйте немного позже',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    this.nextRequestAt = Date.now() + wait + 250;
    if (wait) await setTimeout(wait);
    const url = new URL('https://api.geoapify.com/v1/geocode/autocomplete');
    url.search = new URLSearchParams({
      text: query,
      type: 'city',
      lang: 'ru',
      limit: '5',
      format: 'json',
      apiKey,
    }).toString();
    let response: Response;
    try {
      response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    } catch {
      throw new ServiceUnavailableException(
        'Не удалось связаться с поиском городов',
      );
    }
    if (response.status === 429)
      throw new HttpException(
        'Поиск временно ограничен, попробуйте позже',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    if (!response.ok)
      throw new ServiceUnavailableException(
        'Поиск городов временно недоступен',
      );
    const parsed = providerResponseSchema.safeParse(
      await response.json().catch(() => null),
    );
    if (!parsed.success)
      throw new ServiceUnavailableException(
        'Не удалось получить результаты поиска',
      );
    const seen = new Set<string>();
    const results: CityResult[] = [];
    try {
      for (const raw of parsed.data.results) {
        const city = providerCitySchema.safeParse(raw);
        if (!city.success || seen.has(city.data.place_id)) continue;
        seen.add(city.data.place_id);
        const source = city.data;
        const name = source.city ?? source.name;
        if (!name) continue;
        const data = {
          name,
          country: source.country ?? null,
          countryCode: source.country_code ?? null,
          region: source.state ?? null,
          latitude: source.lat,
          longitude: source.lon,
        };
        results.push(
          await this.prisma.city.upsert({
            where: { providerId: source.place_id },
            create: { providerId: source.place_id, ...data },
            update: data,
            select: citySelect,
          }),
        );
      }
    } catch {
      throw new ServiceUnavailableException(
        'Не удалось сохранить результаты поиска',
      );
    }
    if (parsed.data.results.length > 0 && results.length === 0) {
      throw new ServiceUnavailableException(
        'Не удалось распознать результаты поиска',
      );
    }
    return results;
  }
}
