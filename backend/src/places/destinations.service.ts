import { Injectable, NotFoundException } from '@nestjs/common';
import { CitiesService } from '../cities/cities.service';
import { citySelect } from '../cities/city.schema';
import { PrismaService } from '../database/prisma.service';
import type { Prisma } from '../generated/prisma/client';
import { TripTransactionService } from '../trips/trip-transaction.service';
import { imageSelect, presentImage } from './place.presenter';
import { CityPhotosService } from '../cities/city-photos.service';

const selection = { ...citySelect, ...imageSelect };
type City = Prisma.CityGetPayload<{ select: typeof selection }>;

function present(city: City) {
  const { id, name, country, countryCode, region, latitude, longitude } = city;
  return {
    id,
    name,
    country,
    countryCode,
    region,
    latitude,
    longitude,
    image: presentImage(city),
  };
}

@Injectable()
export class DestinationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cities: CitiesService,
    private readonly photos: CityPhotosService,
    private readonly transactions: TripTransactionService,
  ) {}

  async get(id: string) {
    await this.transactions.execute(() => this.photos.refresh({ id }));
    const city = await this.transactions.execute(() =>
      this.prisma.city.findUnique({ where: { id }, select: selection }),
    );
    if (!city) throw new NotFoundException('Город не найден');
    return present(city);
  }

  async list({
    page,
    country,
    query,
    view,
  }: {
    page: number;
    country?: string;
    query?: string;
    view: 'grid' | 'list';
  }) {
    const size = 12;
    const matches = query ? await this.cities.search(query) : undefined;
    const scope: Prisma.CityWhereInput = matches
      ? { id: { in: matches.map((city) => city.id) } }
      : {};
    const where = { ...scope, ...(country ? { country } : {}) };
    await this.transactions.execute(() => this.photos.refresh(where));
    return this.transactions.execute(async () => {
      const [countries, total, illustrated] = await this.prisma.$transaction([
        this.prisma.city.groupBy({
          by: ['country'],
          where: { ...scope, country: { not: null } },
          orderBy: { country: 'asc' },
        }),
        this.prisma.city.count({ where }),
        this.prisma.city.count({
          where: { ...where, imageUrl: { not: null } },
        }),
      ]);
      const skip = (page - 1) * size;
      const rows: City[] = [];
      const orderBy = [
        { name: 'asc' },
        { id: 'asc' },
      ] satisfies Prisma.CityOrderByWithRelationInput[];
      if (skip < illustrated)
        rows.push(
          ...(await this.prisma.city.findMany({
            where: { ...where, imageUrl: { not: null } },
            orderBy,
            skip,
            take: size,
            select: selection,
          })),
        );
      if (view === 'list' && rows.length < size && total > illustrated)
        rows.push(
          ...(await this.prisma.city.findMany({
            where: { ...where, imageUrl: null },
            orderBy,
            skip: Math.max(0, skip - illustrated),
            take: size - rows.length,
            select: selection,
          })),
        );
      if (matches) {
        const rank = matches.map((city) => city.id);
        rows.sort(
          (a, b) =>
            Number(!!b.imageUrl) - Number(!!a.imageUrl) ||
            rank.indexOf(a.id) - rank.indexOf(b.id),
        );
      }
      return {
        items: rows.map(present),
        countries: countries.flatMap(({ country }) =>
          country ? [country] : [],
        ),
        hasMore: skip + size < (view === 'grid' ? illustrated : total),
        total,
        illustrated,
      };
    });
  }
}
