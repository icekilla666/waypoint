import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { Prisma } from '../generated/prisma/client';
import { WikiService } from '../places/wiki.service';

@Injectable()
export class CityPhotosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly wiki: WikiService,
  ) {}

  async refresh(where: Prisma.CityWhereInput) {
    const batch = await this.prisma.city.findMany({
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
    });
    if (!batch.length) return 0;
    const photos = await this.wiki.previewPhotos(batch, 10000);
    const rows = batch.map(({ id }, index) => ({ id, ...photos[index] }));
    await this.prisma.$executeRaw`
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
    `;
    return batch.length;
  }
}
