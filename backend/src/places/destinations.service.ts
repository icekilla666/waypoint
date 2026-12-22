import { Injectable, NotFoundException } from '@nestjs/common';
import { CitiesService } from '../cities/cities.service';
import { citySelect } from '../cities/city.schema';
import { PrismaService } from '../database/prisma.service';
import type { Prisma } from '../generated/prisma/client';
import { TripTransactionService } from '../trips/trip-transaction.service';
import { imageSelect, presentImage } from './place.presenter';
import { WikiService } from './wiki.service';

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
    private readonly wiki: WikiService,
    private readonly transactions: TripTransactionService,
  ) {}

  async refresh(where: Prisma.CityWhereInput) {
    const batch = await this.transactions.execute(() =>
      this.prisma.city.findMany({
        where: {
          AND: [
            where,
            {
              OR: [
                { imageFetchedAt: null },
                {
                  imageUrl: null,
                  imageFetchedAt: { lt: new Date(Date.now() - 30 * 60_000) },
                },
                {
                  imageFetchedAt: { lt: new Date(Date.now() - 24 * 3600_000) },
                },
              ],
            },
          ],
        },
        orderBy: [
          { imageFetchedAt: { sort: 'asc', nulls: 'first' } },
          { name: 'asc' },
          { id: 'asc' },
        ],
        select: { id: true, name: true, latitude: true, longitude: true },
        take: 24,
      }),
    );
    if (!batch.length) return 0;
    const photos = await this.wiki.previewPhotos(batch, 10000);
    const rows = batch.map(({ id }, index) => ({ id, ...photos[index] }));
    await this.transactions.execute(
      () => this.prisma.$executeRaw`
      UPDATE cities AS c SET
        image_url=COALESCE(p."imageUrl",c.image_url),
        image_author=COALESCE(p."imageAuthor",c.image_author),
        image_license=COALESCE(p."imageLicense",c.image_license),
        image_license_url=COALESCE(p."imageLicenseUrl",c.image_license_url),
        image_source_url=COALESCE(p."imageSourceUrl",c.image_source_url),
        image_fetched_at=NOW()
      FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) AS p(
        id uuid, "imageUrl" text, "imageAuthor" text, "imageLicense" text,
        "imageLicenseUrl" text, "imageSourceUrl" text
      ) WHERE c.id=p.id
    `,
    );
    return batch.length;
  }

  async get(id: string) {
    await this.refresh({ id });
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
    await this.refresh(where);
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
