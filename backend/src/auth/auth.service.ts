import {
  ConflictException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import { PrismaService } from '../database/prisma.service';
import { Prisma } from '../generated/prisma/client';
import { fallbackPasswordHash, hashPassword, verifyPassword } from './password';
import type { LoginInput } from './login.schema';
import { publicUserSelect } from './session.constants';
import { SessionService } from './session.service';
import type { RegistrationInput } from './registration.schema';
import type { ProfileInput } from './profile.schema';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: SessionService,
  ) {}

  async register(input: RegistrationInput) {
    const passwordHash = await hashPassword(input.password);

    try {
      return await this.prisma.$transaction(async (database) => {
        const user = await database.user.create({
          data: { name: input.name, email: input.email, passwordHash },
          select: publicUserSelect,
        });
        const token = await this.sessions.create(database, user.id);
        return { user, token };
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Этот email уже используется');
      }

      throw new ServiceUnavailableException(
        'Не удалось создать аккаунт, попробуйте позже',
      );
    }
  }

  async updateProfile(userId: string, input: ProfileInput) {
    try {
      return await this.prisma.user.update({
        where: { id: userId },
        data: { name: input.name },
        select: publicUserSelect,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new UnauthorizedException('Войдите в аккаунт');
      }
      throw new ServiceUnavailableException(
        'Не удалось сохранить профиль, попробуйте позже',
      );
    }
  }

  async login(input: LoginInput) {
    const account = await this.prisma.user
      .findUnique({
        where: { email: input.email },
        select: { ...publicUserSelect, passwordHash: true },
      })
      .catch(() => {
        throw new ServiceUnavailableException('Сервис временно недоступен');
      });
    const valid = await verifyPassword(
      input.password,
      account?.passwordHash ?? fallbackPasswordHash,
    );
    if (!account || !valid)
      throw new UnauthorizedException('Неверный email или пароль');
    const token = await this.sessions
      .create(this.prisma, account.id)
      .catch(() => {
        throw new ServiceUnavailableException(
          'Не удалось войти, попробуйте позже',
        );
      });
    return {
      user: {
        id: account.id,
        name: account.name,
        email: account.email,
        createdAt: account.createdAt,
      },
      token,
    };
  }
}
