import { z } from 'zod';

import { tripRoleSchema } from '@/features/trips/trip-role';
import { requestTrip, TripError } from '@/features/trips/trips.api';

const memberRole = z.enum(['EDITOR', 'VIEWER']);
const sharingSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  role: tripRoleSchema,
  updatedAt: z.iso.datetime(),
  members: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      email: z.string().nullable(),
      role: tripRoleSchema,
      joinedAt: z.iso.datetime(),
    }),
  ),
  invitations: z.array(
    z.object({
      id: z.uuid(),
      email: z.string(),
      role: memberRole,
      expiresAt: z.iso.datetime(),
      createdAt: z.iso.datetime(),
    }),
  ),
});
const createdInvitationSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  role: memberRole,
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  expiresAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
const previewSchema = z.object({
  title: z.string(),
  ownerName: z.string(),
  role: memberRole,
  expiresAt: z.iso.datetime(),
});
export type Sharing = z.infer<typeof sharingSchema>;
export type InvitationPreview = z.infer<typeof previewSchema>;

const messages: Record<string, string> = {
  INVITATION_SELF: 'Вы уже владелец этого путешествия',
  ALREADY_MEMBER: 'Этот аккаунт уже участвует в путешествии',
  MEMBER_LIMIT: 'В путешествии может быть до 20 участников',
  INVITATION_LIMIT: 'Можно создать до 20 действующих приглашений',
  OWNER_IMMUTABLE: 'Изменять роль и удалять владельца нельзя',
};

async function request(
  path: string,
  body?: unknown,
  signal?: AbortSignal,
  method?: 'GET' | 'POST' | 'DELETE' | 'PATCH',
) {
  try {
    return await requestTrip(path, body, signal, method);
  } catch (error) {
    if (error instanceof TripError) {
      const message = error.code && messages[error.code];
      if (message) throw new TripError(message, error.status, error.code);
      if (error.status === 404 && path.startsWith('/invitations/'))
        throw new TripError(
          'Ссылка недоступна, истекла или предназначена для другого аккаунта',
          404,
        );
      if (error.status === 400 && path.includes('/sharing/members/'))
        throw new TripError('Проверьте роль и обновите список участников', 400);
      if (error.status === 404 && path.includes('/sharing/members/'))
        throw new TripError('Участник недоступен, обновите список', 404);
      if (error.status === 400)
        throw new TripError('Проверьте email, роль и ссылку приглашения', 400);
    }
    throw error;
  }
}

export async function getSharing(id: string, signal?: AbortSignal) {
  const parsed = sharingSchema.safeParse(
    await request(`/${encodeURIComponent(id)}/sharing`, undefined, signal),
  );
  if (!parsed.success)
    throw new TripError('Не удалось получить участников путешествия', 502);
  return parsed.data;
}

export async function createInvitation(
  trip: Pick<Sharing, 'id' | 'updatedAt'>,
  input: { email: string; role: 'EDITOR' | 'VIEWER' },
) {
  const parsed = createdInvitationSchema.safeParse(
    await request(`/${encodeURIComponent(trip.id)}/sharing/invitations`, {
      ...input,
      updatedAt: trip.updatedAt,
    }),
  );
  if (!parsed.success)
    throw new TripError(
      'Не удалось подтвердить создание приглашения, обновите список',
      502,
    );
  return parsed.data;
}

export async function revokeInvitation(
  trip: Pick<Sharing, 'id' | 'updatedAt'>,
  id: string,
) {
  return confirmChange(
    await request(
      `/${encodeURIComponent(trip.id)}/sharing/invitations/${encodeURIComponent(id)}`,
      { updatedAt: trip.updatedAt },
      undefined,
      'DELETE',
    ),
  );
}

function confirmChange(value: unknown) {
  const parsed = z
    .object({ id: z.uuid(), updatedAt: z.iso.datetime() })
    .safeParse(value);
  if (!parsed.success)
    throw new TripError(
      'Не удалось подтвердить изменение доступа, обновите список',
      502,
    );
  return parsed.data;
}

export async function changeMemberRole(
  trip: Pick<Sharing, 'id' | 'updatedAt'>,
  memberId: string,
  role: 'EDITOR' | 'VIEWER',
) {
  return confirmChange(
    await request(
      `/${encodeURIComponent(trip.id)}/sharing/members/${encodeURIComponent(memberId)}`,
      { role, updatedAt: trip.updatedAt },
      undefined,
      'PATCH',
    ),
  );
}

export async function removeMember(
  trip: Pick<Sharing, 'id' | 'updatedAt'>,
  memberId: string,
) {
  return confirmChange(
    await request(
      `/${encodeURIComponent(trip.id)}/sharing/members/${encodeURIComponent(memberId)}`,
      { updatedAt: trip.updatedAt },
      undefined,
      'DELETE',
    ),
  );
}

export async function previewInvitation(token: string) {
  const parsed = previewSchema.safeParse(
    await request('/invitations/preview', { token }),
  );
  if (!parsed.success)
    throw new TripError('Не удалось проверить приглашение', 502);
  return parsed.data;
}

export async function acceptInvitation(token: string) {
  const parsed = z
    .object({ id: z.uuid(), role: memberRole })
    .safeParse(await request('/invitations/accept', { token }));
  if (!parsed.success)
    throw new TripError(
      'Не удалось подтвердить присоединение, откройте список путешествий',
      502,
    );
  return parsed.data;
}
