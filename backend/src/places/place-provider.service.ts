import {
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { setTimeout } from 'node:timers/promises';
import { z } from 'zod';
import type { Environment } from '../config/environment';
import { readResponse } from '../common/read-response';
import {
  providerPlaceDetailsSchema,
  providerPlaceSchema,
  type PlaceSearch,
} from './place.schema';

type SearchResult = z.infer<typeof providerPlaceSchema>;

@Injectable()
export class PlaceProviderService {
  private nextRequestAt = 0;
  private readonly cache = new Map<
    string,
    { expiresAt: number; results: SearchResult[] }
  >();
  private readonly pending = new Map<string, Promise<SearchResult[]>>();

  constructor(private readonly config: ConfigService<Environment, true>) {}

  async search(
    city: { latitude: number; longitude: number },
    input: PlaceSearch,
  ) {
    const key = `${city.latitude}:${city.longitude}:${input.category}:${input.query.toLowerCase()}`;
    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > Date.now()) return cached.results;
    const pending = this.pending.get(key);
    if (pending) return pending;
    if (this.pending.size >= 16) this.limited();
    const request = this.loadSearch(city, input)
      .then((results) => {
        if (this.cache.size >= 100)
          this.cache.delete(this.cache.keys().next().value!);
        this.cache.set(key, { results, expiresAt: Date.now() + 10 * 60_000 });
        return results;
      })
      .finally(() => this.pending.delete(key));
    this.pending.set(key, request);
    return request;
  }

  private async loadSearch(
    city: { latitude: number; longitude: number },
    input: PlaceSearch,
  ) {
    const raw = await this.request(input.query ? 'autosuggest' : 'radius', {
      radius: '10000',
      lat: String(city.latitude),
      lon: String(city.longitude),
      kinds: input.category,
      limit: '20',
      format: 'json',
      ...(input.query ? { name: input.query } : {}),
    });
    const list = z.array(z.unknown()).max(20).safeParse(raw);
    if (!list.success) this.unavailable();
    const seen = new Set<string>();
    const results: SearchResult[] = [];
    let recognized = 0;
    for (const item of list.data) {
      const parsed = providerPlaceSchema.safeParse(item);
      if (!parsed.success) continue;
      recognized++;
      if (!parsed.data.name || seen.has(parsed.data.xid)) continue;
      seen.add(parsed.data.xid);
      results.push(parsed.data);
    }
    if (list.data.length && !recognized) this.unavailable();
    return results;
  }

  async details(providerId: string) {
    const parsed = providerPlaceDetailsSchema.safeParse(
      await this.request(`xid/${encodeURIComponent(providerId)}`, {}),
    );
    if (!parsed.success || parsed.data.xid !== providerId) this.unavailable();
    return parsed.data;
  }

  private async request(path: string, params: Record<string, string>) {
    const apiKey = this.config.get('OPENTRIPMAP_API_KEY', { infer: true });
    if (!apiKey) this.unavailable();
    const now = Date.now();
    const wait = Math.max(0, this.nextRequestAt - now);
    if (wait > 2000) this.limited();
    this.nextRequestAt = now + wait + 500;
    if (wait) await setTimeout(wait);
    const url = new URL(`https://api.opentripmap.com/0.1/ru/places/${path}`);
    url.search = new URLSearchParams({ ...params, apikey: apiKey }).toString();
    let response: Response;
    try {
      response = await fetch(url, {
        signal: AbortSignal.timeout(8000),
        redirect: 'error',
      });
    } catch {
      this.unavailable();
    }
    if (response.status === 429) {
      await response.body?.cancel();
      this.limited();
    }
    if (response.status === 404) {
      await response.body?.cancel();
      throw new NotFoundException({
        code: 'PLACE_NOT_FOUND',
        message: 'Место не найдено у поставщика данных',
      });
    }
    if (!response.ok) {
      await response.body?.cancel();
      this.unavailable();
    }
    try {
      return JSON.parse(
        (await readResponse(response, 2 * 1024 * 1024)).toString(),
      ) as unknown;
    } catch {
      this.unavailable();
    }
  }

  private unavailable(): never {
    throw new ServiceUnavailableException({
      code: 'PLACES_UNAVAILABLE',
      message: 'Поиск достопримечательностей временно недоступен',
    });
  }
  private limited(): never {
    throw new HttpException(
      'Поиск достопримечательностей занят, попробуйте позже',
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
