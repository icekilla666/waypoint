import {
  ConflictException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';

import { PrismaService } from '../database/prisma.service';
import { Prisma } from '../generated/prisma/client';
import { hashPassword } from './password';
import type { RegistrationInput } from './registration.schema';

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  async register(input: RegistrationInput) {
    const passwordHash = await hashPassword(input.password);

    try {
      return await this.prisma.user.create({
        data: { name: input.name, email: input.email, passwordHash },
        select: { id: true, name: true, email: true, createdAt: true },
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
}
