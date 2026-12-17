import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Prisma, TripMemberRole } from '../generated/prisma/client';

export type TripRole = 'OWNER' | TripMemberRole;
export const tripAccessSelect = {
  ownerId: true,
  members: { select: { userId: true, role: true } },
} satisfies Prisma.TripSelect;

export function tripAccessWhere(userId: string): Prisma.TripWhereInput {
  return { OR: [{ ownerId: userId }, { members: { some: { userId } } }] };
}

export function tripRole(
  trip: {
    ownerId: string;
    members: { userId: string; role: TripMemberRole }[];
  },
  userId: string,
): TripRole {
  if (trip.ownerId === userId) return 'OWNER';
  const member = trip.members.find((member) => member.userId === userId);
  if (!member) throw new NotFoundException('Путешествие не найдено');
  return member.role;
}

export function requireTripWrite(role: TripRole, ownerOnly = false) {
  if (ownerOnly && role !== 'OWNER')
    throw new ForbiddenException({
      code: 'TRIP_OWNER_REQUIRED',
      message: 'Это действие доступно только владельцу путешествия',
    });
  if (role === 'VIEWER')
    throw new ForbiddenException({
      code: 'TRIP_READ_ONLY',
      message: 'Путешествие доступно только для просмотра',
    });
}
