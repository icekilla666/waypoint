import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';

import { PrismaService } from '../database/prisma.service';
import { Prisma } from '../generated/prisma/client';
import { tripAccessWhere, tripRole } from '../trips/trip-access';
import { TripTransactionService } from '../trips/trip-transaction.service';
import { MAX_TRIP_PARTICIPANTS, type InvitationInput } from './sharing.schema';

@Injectable()
export class SharingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly transactions: TripTransactionService,
  ) {}

  get(userId: string, tripId: string) {
    return this.transactions.execute(() =>
      this.prisma.$transaction(
        async (database) => {
          const trip = await database.trip.findFirst({
            where: { id: tripId, ...tripAccessWhere(userId) },
            select: {
              id: true,
              ownerId: true,
              title: true,
              updatedAt: true,
              createdAt: true,
              owner: { select: { id: true, name: true, email: true } },
              members: {
                orderBy: [{ joinedAt: 'asc' }, { userId: 'asc' }],
                select: {
                  userId: true,
                  role: true,
                  joinedAt: true,
                  user: { select: { id: true, name: true, email: true } },
                },
              },
            },
          });
          if (!trip) throw new NotFoundException('Путешествие не найдено');
          const role = tripRole(trip, userId);
          const invitations =
            role === 'OWNER'
              ? await database.tripInvitation.findMany({
                  where: {
                    tripId,
                    acceptedAt: null,
                    revokedAt: null,
                    expiresAt: { gt: new Date() },
                  },
                  orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
                  select: {
                    id: true,
                    email: true,
                    role: true,
                    expiresAt: true,
                    createdAt: true,
                  },
                })
              : [];
          return {
            id: trip.id,
            title: trip.title,
            role,
            updatedAt: trip.updatedAt,
            members: [
              {
                id: trip.owner.id,
                name: trip.owner.name,
                email: role === 'OWNER' ? trip.owner.email : null,
                role: 'OWNER' as const,
                joinedAt: trip.createdAt,
              },
              ...trip.members.map((member) => ({
                id: member.user.id,
                name: member.user.name,
                email: role === 'OWNER' ? member.user.email : null,
                role: member.role,
                joinedAt: member.joinedAt,
              })),
            ],
            invitations,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
      ),
    );
  }

  create(
    userId: string,
    email: string,
    tripId: string,
    input: InvitationInput,
  ) {
    return this.transactions.change(
      userId,
      tripId,
      input.updatedAt,
      async (database, updatedAt) => {
        if (input.email === email)
          throw new BadRequestException({
            code: 'INVITATION_SELF',
            message: 'Вы уже владелец этого путешествия',
          });
        if (
          await database.tripMember.count({
            where: { tripId, user: { email: input.email } },
          })
        )
          throw new ConflictException({
            code: 'ALREADY_MEMBER',
            message: 'Этот пользователь уже участвует в путешествии',
          });
        if (
          (await database.tripMember.count({ where: { tripId } })) >=
          MAX_TRIP_PARTICIPANTS - 1
        )
          throw new BadRequestException({
            code: 'MEMBER_LIMIT',
            message: 'В путешествии может быть до 20 участников',
          });
        const now = new Date();
        await database.tripInvitation.updateMany({
          where: {
            tripId,
            email: input.email,
            acceptedAt: null,
            revokedAt: null,
          },
          data: { revokedAt: now },
        });
        if (
          (await database.tripInvitation.count({
            where: {
              tripId,
              acceptedAt: null,
              revokedAt: null,
              expiresAt: { gt: now },
            },
          })) >= 20
        )
          throw new BadRequestException({
            code: 'INVITATION_LIMIT',
            message: 'Можно создать до 20 действующих приглашений',
          });
        const token = randomBytes(32).toString('base64url');
        const invitation = await database.tripInvitation.create({
          data: {
            tripId,
            email: input.email,
            role: input.role,
            tokenHash: this.hash(token),
            expiresAt: new Date(now.getTime() + 7 * 86400_000),
          },
          select: { id: true, email: true, role: true, expiresAt: true },
        });
        return { ...invitation, token, updatedAt };
      },
      true,
    );
  }

  revoke(userId: string, tripId: string, id: string, version: string) {
    return this.transactions.change(
      userId,
      tripId,
      version,
      async (database, updatedAt) => {
        const result = await database.tripInvitation.updateMany({
          where: { id, tripId, acceptedAt: null, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        if (result.count !== 1)
          throw new NotFoundException('Приглашение недоступно');
        return { id: tripId, updatedAt };
      },
      true,
    );
  }

  private hash(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  changeRole(
    userId: string,
    tripId: string,
    memberId: string,
    role: 'EDITOR' | 'VIEWER',
    version: string,
  ) {
    return this.transactions.change(
      userId,
      tripId,
      version,
      async (database, updatedAt) => {
        if (memberId === userId)
          throw new BadRequestException({
            code: 'OWNER_IMMUTABLE',
            message: 'Роль владельца изменить нельзя',
          });
        const result = await database.tripMember.updateMany({
          where: { tripId, userId: memberId },
          data: { role },
        });
        if (result.count !== 1)
          throw new NotFoundException('Участник не найден');
        return { id: tripId, updatedAt };
      },
      true,
    );
  }

  removeMember(
    userId: string,
    tripId: string,
    memberId: string,
    version: string,
  ) {
    return this.transactions.change(
      userId,
      tripId,
      version,
      async (database, updatedAt) => {
        if (memberId === userId)
          throw new BadRequestException({
            code: 'OWNER_IMMUTABLE',
            message: 'Владельца нельзя удалить из путешествия',
          });
        const member = await database.tripMember.findUnique({
          where: { tripId_userId: { tripId, userId: memberId } },
          select: { user: { select: { email: true } } },
        });
        if (!member) throw new NotFoundException('Участник не найден');
        const result = await database.tripMember.deleteMany({
          where: { tripId, userId: memberId },
        });
        if (result.count !== 1)
          throw new NotFoundException('Участник не найден');
        await database.tripInvitation.updateMany({
          where: {
            tripId,
            email: member.user.email,
            acceptedAt: null,
            revokedAt: null,
          },
          data: { revokedAt: new Date() },
        });
        return { id: tripId, updatedAt };
      },
      true,
    );
  }

  private async invitation(
    database: Prisma.TransactionClient,
    token: string,
    email: string,
  ) {
    const invitation = await database.tripInvitation.findUnique({
      where: { tokenHash: this.hash(token) },
      include: {
        trip: {
          select: { id: true, title: true, owner: { select: { name: true } } },
        },
      },
    });
    if (
      !invitation ||
      invitation.email !== email ||
      invitation.acceptedAt !== null ||
      invitation.revokedAt !== null ||
      invitation.expiresAt <= new Date()
    )
      throw new NotFoundException(
        'Приглашение недоступно или срок его действия истёк',
      );
    return invitation;
  }

  preview(token: string, email: string) {
    return this.transactions.execute(async () => {
      const invitation = await this.invitation(this.prisma, token, email);
      return {
        title: invitation.trip.title,
        ownerName: invitation.trip.owner.name,
        role: invitation.role,
        expiresAt: invitation.expiresAt,
      };
    });
  }

  accept(token: string, userId: string, email: string) {
    return this.transactions.execute(() =>
      this.prisma.$transaction(async (database) => {
        const original = await this.invitation(database, token, email);
        await database.$queryRaw`SELECT id FROM trips WHERE id = ${original.tripId}::uuid FOR UPDATE`;
        const invitation = await this.invitation(database, token, email);
        const trip = await database.trip.findUniqueOrThrow({
          where: { id: invitation.tripId },
          select: { ownerId: true, updatedAt: true },
        });
        if (
          trip.ownerId === userId ||
          (await database.tripMember.count({
            where: { tripId: invitation.tripId, userId },
          }))
        )
          throw new ConflictException({
            code: 'ALREADY_MEMBER',
            message: 'Вы уже участвуете в путешествии',
          });
        if (
          (await database.tripMember.count({
            where: { tripId: invitation.tripId },
          })) >=
          MAX_TRIP_PARTICIPANTS - 1
        )
          throw new ConflictException({
            code: 'MEMBER_LIMIT',
            message: 'В путешествии может быть до 20 участников',
          });
        await database.tripMember.create({
          data: { tripId: invitation.tripId, userId, role: invitation.role },
        });
        await database.tripInvitation.update({
          where: { id: invitation.id },
          data: { acceptedAt: new Date() },
        });
        await database.trip.update({
          where: { id: invitation.tripId },
          data: {
            updatedAt: new Date(
              Math.max(Date.now(), trip.updatedAt.getTime() + 1),
            ),
          },
        });
        return { id: invitation.tripId, role: invitation.role };
      }),
    );
  }
}
