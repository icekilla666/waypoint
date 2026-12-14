import {
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';

import { PrismaService } from '../database/prisma.service';
import type { Prisma } from '../generated/prisma/client';
import { publicUserSelect, SESSION_TTL_SECONDS } from './session.constants';

const tokenSchema = z.object({ sub: z.uuid(), sid: z.uuid(), exp: z.number() });

@Injectable()
export class SessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async create(database: Prisma.TransactionClient, userId: string) {
    const id = randomUUID();
    const token = await this.jwt.signAsync({ sub: userId, sid: id });
    await database.session.deleteMany({
      where: { userId, expiresAt: { lte: new Date() } },
    });
    await database.session.create({
      data: {
        id,
        userId,
        expiresAt: new Date(Date.now() + SESSION_TTL_SECONDS * 1000),
      },
    });
    return token;
  }

  private async claims(token: string | undefined) {
    if (!token) throw new UnauthorizedException('Войдите в аккаунт');
    try {
      return tokenSchema.parse(
        await this.jwt.verifyAsync<Record<string, unknown>>(token),
      );
    } catch {
      throw new UnauthorizedException('Войдите в аккаунт');
    }
  }

  async authenticate(token: string | undefined) {
    const claims = await this.claims(token);
    const session = await this.prisma.session
      .findFirst({
        where: {
          id: claims.sid,
          userId: claims.sub,
          expiresAt: { gt: new Date() },
        },
        select: { id: true, user: { select: publicUserSelect } },
      })
      .catch(() => {
        throw new ServiceUnavailableException('Сервис временно недоступен');
      });
    if (!session) throw new UnauthorizedException('Войдите в аккаунт');
    return session;
  }

  async revoke(token: string | undefined) {
    let claims: z.infer<typeof tokenSchema>;
    try {
      claims = await this.claims(token);
    } catch (error) {
      if (error instanceof UnauthorizedException) return;
      throw error;
    }
    await this.prisma.session
      .deleteMany({ where: { id: claims.sid, userId: claims.sub } })
      .catch(() => {
        throw new ServiceUnavailableException(
          'Не удалось завершить сессию, попробуйте ещё раз',
        );
      });
  }
}
