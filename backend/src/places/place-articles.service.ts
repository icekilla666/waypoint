import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../database/prisma.service';
import { TripTransactionService } from '../trips/trip-transaction.service';
import { placeSelect } from './place.schema';
import { PlaceProviderService } from './place-provider.service';
import { WikiService } from './wiki.service';

type PlaceRecord = Prisma.PlaceGetPayload<{ select: typeof placeSelect }>;

@Injectable()
export class PlaceArticlesService {
  private readonly pending = new Map<
    string,
    Promise<{ text: string; sourceUrl: string; fetchedAt: Date } | null>
  >();
  constructor(
    private readonly prisma: PrismaService,
    private readonly transactions: TripTransactionService,
    private readonly provider: PlaceProviderService,
    private readonly wiki: WikiService,
  ) {}

  async get(place: PlaceRecord) {
    const sourceUrl = place.descriptionUrl ?? place.sourceUrl;
    const cached = await this.transactions.execute(() =>
      this.prisma.place.findUniqueOrThrow({
        where: { id: place.id },
        select: {
          articleText: true,
          articleSourceUrl: true,
          articleFetchedAt: true,
        },
      }),
    );
    const lifetime = cached.articleText === null ? 5 * 60_000 : 24 * 3600_000;
    if (
      cached.articleSourceUrl === sourceUrl &&
      cached.articleFetchedAt &&
      Date.now() - cached.articleFetchedAt.getTime() < lifetime
    )
      return cached.articleText
        ? {
            text: cached.articleText,
            sourceUrl,
            fetchedAt: cached.articleFetchedAt,
          }
        : null;
    const pending = this.pending.get(place.id);
    if (pending) return pending;
    if (this.pending.size >= 16)
      throw new HttpException(
        'Загрузка мест временно ограничена, попробуйте позже',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    const request = this.load(place, cached).finally(() =>
      this.pending.delete(place.id),
    );
    this.pending.set(place.id, request);
    return request;
  }

  private async load(
    place: PlaceRecord,
    cached: { articleText: string | null; articleSourceUrl: string | null },
  ) {
    let text: string | null = null;
    if (place.descriptionUrl)
      text = await this.wiki.article(place.descriptionUrl);
    else {
      const detail = await this.provider
        .details(place.providerId)
        .catch(() => null);
      if (detail)
        text =
          detail.info?.descr?.trim() ||
          detail.wikipedia_extracts?.text?.trim() ||
          place.description;
    }
    const sourceUrl = place.descriptionUrl ?? place.sourceUrl;
    const saved = await this.transactions.execute(() =>
      this.prisma.place.update({
        where: { id: place.id },
        data: {
          articleText:
            text ??
            (cached.articleSourceUrl === sourceUrl ? cached.articleText : null),
          articleSourceUrl: sourceUrl,
          articleFetchedAt: new Date(),
        },
        select: { articleText: true, articleFetchedAt: true },
      }),
    );
    return saved.articleText
      ? {
          text: saved.articleText,
          sourceUrl,
          fetchedAt: saved.articleFetchedAt!,
        }
      : null;
  }
}
