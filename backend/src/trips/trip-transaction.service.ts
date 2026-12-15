import {
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { PrismaService } from '../database/prisma.service';
import { Prisma } from '../generated/prisma/client';

@Injectable()
export class TripTransactionService {
  constructor(private readonly prisma: PrismaService) {}

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (error instanceof HttpException) throw error;
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      )
        throw new BadRequestException(
          'Данные путешествия изменились, обновите страницу',
        );
      throw new ServiceUnavailableException(
        'Не удалось загрузить или сохранить путешествие, попробуйте позже',
      );
    }
  }

  change<T>(
    ownerId: string,
    id: string,
    version: string,
    operation: (
      database: Prisma.TransactionClient,
      updatedAt: Date,
    ) => Promise<T>,
  ) {
    return this.execute(() =>
      this.prisma.$transaction(async (database) => {
        const trip = await database.trip.findFirst({
          where: { id, ownerId },
          select: { updatedAt: true },
        });
        if (!trip) throw new NotFoundException('Путешествие не найдено');
        if (trip.updatedAt.getTime() !== new Date(version).getTime())
          throw new ConflictException(
            'Путешествие уже изменено, загрузите актуальные данные',
          );
        const updatedAt = new Date(
          Math.max(Date.now(), trip.updatedAt.getTime() + 1),
        );
        const changed = await database.trip.updateMany({
          where: { id, ownerId, updatedAt: trip.updatedAt },
          data: { updatedAt },
        });
        if (changed.count !== 1)
          throw new ConflictException(
            'Путешествие уже изменено или удалено, обновите страницу',
          );
        return operation(database, updatedAt);
      }),
    );
  }
}
