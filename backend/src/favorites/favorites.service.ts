import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { presentPlace } from '../places/place.presenter';
import { placeSelect } from '../places/place.schema';
import { TripTransactionService } from '../trips/trip-transaction.service';

@Injectable()
export class FavoritesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly transactions: TripTransactionService,
  ) {}

  list(userId: string, page: number) {
    return this.transactions.execute(async () => {
      const pageSize = 12;
      const [favorites, total] = await this.prisma.$transaction(
        [
          this.prisma.favorite.findMany({
            where: { userId },
            orderBy: [{ createdAt: 'desc' }, { placeId: 'desc' }],
            skip: (page - 1) * pageSize,
            take: pageSize,
            select: { createdAt: true, place: { select: placeSelect } },
          }),
          this.prisma.favorite.count({ where: { userId } }),
        ],
        { isolationLevel: 'RepeatableRead' },
      );
      return {
        items: favorites.map((favorite) => ({
          createdAt: favorite.createdAt,
          place: presentPlace(favorite.place),
        })),
        total,
        page,
        pageSize,
      };
    });
  }

  status(userId: string, placeId: string) {
    return this.transactions.execute(async () => {
      const favorite = await this.prisma.favorite.findUnique({
        where: { userId_placeId: { userId, placeId } },
        select: { placeId: true },
      });
      return { placeId, saved: !!favorite };
    });
  }

  save(userId: string, placeId: string) {
    return this.transactions.execute(async () => {
      const place = await this.prisma.place.findUnique({
        where: { id: placeId },
        select: { id: true },
      });
      if (!place)
        throw new NotFoundException(
          'Место не найдено, откройте его карточку заново',
        );
      await this.prisma.favorite.createMany({
        data: [{ userId, placeId }],
        skipDuplicates: true,
      });
      return { placeId, saved: true };
    });
  }

  remove(userId: string, placeId: string) {
    return this.transactions.execute(async () => {
      await this.prisma.favorite.deleteMany({ where: { userId, placeId } });
    });
  }
}
