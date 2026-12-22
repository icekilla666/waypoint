import {
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import { citySelect } from '../cities/city.schema';
import { PrismaService } from '../database/prisma.service';
import { tripAccessWhere } from '../trips/trip-access';
import { TripTransactionService } from '../trips/trip-transaction.service';
import { placeDistance } from './place-distance';
import { placeSelect, type PlaceSearch } from './place.schema';
import { imageSelect, presentImage, presentPlace } from './place.presenter';
import { PlaceProviderService } from './place-provider.service';
import { WikiService } from './wiki.service';
import { providerImage, wikipediaPage } from './wiki-source';

type PlaceRecord = Prisma.PlaceGetPayload<{ select: typeof placeSelect }>;

@Injectable()
export class PlacesService {
  private readonly pending = new Map<string, Promise<PlaceRecord>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly transactions: TripTransactionService,
    private readonly provider: PlaceProviderService,
    private readonly wiki: WikiService,
  ) {}

  async highlights() {
    const places = await this.transactions.execute(() =>
      this.prisma.place.findMany({
        where: { imageUrl: { not: null }, imageSourceUrl: { not: null } },
        orderBy: { id: 'asc' },
        take: 5,
        select: { id: true, name: true, sourceUrl: true, ...imageSelect },
      }),
    );
    return places.map((place) => ({
      id: place.id,
      name: place.name,
      sourceUrl: place.sourceUrl,
      image: presentImage(place),
    }));
  }

  async cover(userId: string, tripId: string) {
    const where = { id: tripId, ...tripAccessWhere(userId) };
    const trip = await this.transactions.execute(() =>
      this.prisma.trip.findFirst({
        where,
        select: {
          activities: {
            where: {
              place: { imageUrl: { not: null }, imageSourceUrl: { not: null } },
            },
            orderBy: [{ date: 'asc' }, { position: 'asc' }],
            take: 1,
            select: { place: { select: imageSelect } },
          },
          cities: {
            orderBy: { position: 'asc' },
            take: 1,
            select: {
              city: { select: { name: true, latitude: true, longitude: true } },
            },
          },
        },
      }),
    );
    if (!trip) throw new NotFoundException('Путешествие не найдено');
    const place = trip.activities[0]?.place;
    if (place) return { image: presentImage(place) };
    const city = trip.cities[0]?.city;
    const photo = city && (await this.wiki.cityPhoto(city));
    if (!photo) return { image: null };
    const accessible = await this.transactions.execute(() =>
      this.prisma.trip.findFirst({ where, select: { id: true } }),
    );
    if (!accessible) throw new NotFoundException('Путешествие не найдено');
    return { image: presentImage(photo) };
  }

  async destinations(page: number, country?: string) {
    const size = 12;
    const [cities, countries] = await this.transactions.execute(() =>
      this.prisma.$transaction([
        this.prisma.city.findMany({
          where: country ? { country } : {},
          orderBy: [{ name: 'asc' }, { id: 'asc' }],
          skip: (page - 1) * size,
          take: size + 1,
          select: citySelect,
        }),
        this.prisma.city.groupBy({
          by: ['country'],
          where: { country: { not: null } },
          orderBy: { country: 'asc' },
        }),
      ]),
    );
    return {
      items: cities.slice(0, size),
      countries: countries.flatMap(({ country }) => (country ? [country] : [])),
      hasMore: cities.length > size,
    };
  }

  async destination(id: string) {
    const city = await this.transactions.execute(() =>
      this.prisma.city.findUnique({ where: { id }, select: citySelect }),
    );
    if (!city) throw new NotFoundException('Город не найден');
    return city;
  }

  async destinationCover(id: string) {
    const photo = await this.wiki.cityPhoto(await this.destination(id));
    return { image: photo ? presentImage(photo) : null };
  }

  private city(userId: string, tripId: string, cityId: string) {
    return this.transactions.execute(async () => {
      const selected = await this.prisma.tripCity.findFirst({
        where: { tripId, cityId, trip: tripAccessWhere(userId) },
        select: {
          city: {
            select: { id: true, name: true, latitude: true, longitude: true },
          },
        },
      });
      if (!selected)
        throw new NotFoundException('Город не найден в доступном путешествии');
      return selected.city;
    });
  }

  async search(userId: string, tripId: string, input: PlaceSearch) {
    const city = await this.city(userId, tripId, input.cityId);
    const result = await this.nearby(city, input);
    await this.city(userId, tripId, input.cityId);
    return result;
  }

  async explore(input: PlaceSearch) {
    return this.nearby(await this.destination(input.cityId), input);
  }

  private async nearby(
    city: { id: string; latitude: number; longitude: number },
    input: PlaceSearch,
  ) {
    const results = await this.provider.search(city, input);

    const nearby = results.filter(
      (place) =>
        placeDistance(city, {
          latitude: place.point.lat,
          longitude: place.point.lon,
        }) <= 10100,
    );
    const stored = await this.transactions.execute(() =>
      this.prisma.place.findMany({
        where: { providerId: { in: nearby.map((place) => place.xid) } },
        select: { id: true, providerId: true, ...imageSelect },
      }),
    );
    const byId = new Map(stored.map((place) => [place.providerId, place]));
    const items = nearby.map((place) => {
      const record = byId.get(place.xid);
      return {
        id: record?.id ?? null,
        providerId: place.xid,
        name: place.name,
        kinds: place.kinds,
        latitude: place.point.lat,
        longitude: place.point.lon,
        distanceMeters: place.dist ?? null,
        image: record ? presentImage(record) : null,
      };
    });
    const missing = items.filter((item) => !item.image);
    const identifiers = new Map(
      nearby.map((place) => [place.xid, place.wikidata]),
    );
    const photos = await this.wiki.previewPhotos(
      missing.map((item) => ({
        ...item,
        wikidata: identifiers.get(item.providerId),
      })),
      400,
    );
    missing.forEach((item, index) => {
      const photo = photos[index];
      if (photo) item.image = presentImage(photo);
    });
    items.sort((a, b) => Number(!!b.image) - Number(!!a.image));
    return { cityId: city.id, radiusMeters: 10000, items };
  }

  async destinationPlace(cityId: string, providerId: string) {
    const city = await this.destination(cityId);
    const place = await this.resolve(providerId);
    if (placeDistance(city, place) > 10100)
      throw new NotFoundException('Место не найдено рядом с выбранным городом');
    return presentPlace(place);
  }

  async details(
    userId: string,
    tripId: string,
    cityId: string,
    providerId: string,
  ) {
    const city = await this.city(userId, tripId, cityId);
    const place = await this.resolve(providerId);
    const current = await this.city(userId, tripId, cityId);
    if (
      placeDistance(city, place) > 10100 ||
      placeDistance(current, place) > 10100
    )
      throw new NotFoundException('Место не найдено рядом с выбранным городом');
    return presentPlace(place);
  }

  async getSaved(id: string) {
    const saved = await this.transactions.execute(() =>
      this.prisma.place.findUnique({
        where: { id },
        select: { providerId: true },
      }),
    );
    if (!saved) throw new NotFoundException('Место не найдено');
    return this.resolve(saved.providerId);
  }

  private async resolve(providerId: string) {
    const existing = await this.transactions.execute(() =>
      this.prisma.place.findUnique({
        where: { providerId },
        select: placeSelect,
      }),
    );
    let place: PlaceRecord;
    const lifetime =
      existing?.imageUrl || !existing?.descriptionUrl
        ? 24 * 3600_000
        : 5 * 60_000;
    if (existing && Date.now() - existing.fetchedAt.getTime() < lifetime)
      place = existing;
    else {
      const pending = this.pending.get(providerId);
      if (pending) place = await pending;
      else {
        if (this.pending.size >= 16)
          throw new HttpException(
            'Загрузка мест временно ограничена, попробуйте позже',
            HttpStatus.TOO_MANY_REQUESTS,
          );
        const request = this.loadDetails(providerId).finally(() =>
          this.pending.delete(providerId),
        );
        this.pending.set(providerId, request);
        place = await request;
      }
    }
    if (!place.imageUrl) {
      const photo = await this.wiki.cachedPhoto(providerId);
      if (photo) return { ...place, ...photo };
    }
    return place;
  }

  private async loadDetails(providerId: string) {
    const detail = await this.provider.details(providerId);
    const wiki = await this.wiki.enrich(detail.wikipedia);
    const sourceUrl = `https://opentripmap.com/ru/card/${encodeURIComponent(providerId)}`;
    const photo =
      wiki.image ??
      (await this.wiki.cachedPhoto(providerId)) ??
      (!wiki.imageUnavailable
        ? (providerImage(detail.image, sourceUrl) ??
          providerImage(detail.preview?.source, sourceUrl))
        : null);
    const data = {
      name: detail.name,
      kinds: detail.kinds,
      latitude: detail.point.lat,
      longitude: detail.point.lon,
      description:
        wiki.description ||
        detail.wikipedia_extracts?.text?.trim().slice(0, 20000) ||
        detail.info?.descr?.trim().slice(0, 20000) ||
        '',
      descriptionUrl:
        wiki.descriptionUrl ?? wikipediaPage(detail.wikipedia)?.url ?? null,
      sourceUrl,
      ...(photo ??
        (wiki.imageUnavailable
          ? {}
          : {
              imageUrl: null,
              imageAuthor: null,
              imageLicense: null,
              imageLicenseUrl: null,
              imageSourceUrl: null,
            })),
      fetchedAt: new Date(),
    };
    return this.transactions.execute(() =>
      this.prisma.place.upsert({
        where: { providerId },
        create: { providerId, ...data },
        update: data,
        select: placeSelect,
      }),
    );
  }
}
