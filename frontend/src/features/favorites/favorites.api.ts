import { z } from 'zod';
import { placeSchema } from '@/features/places/places.api';

const statusSchema = z.object({ placeId: z.uuid(), saved: z.boolean() });
const pageSchema = z.object({
  items: z.array(z.object({ createdAt: z.iso.datetime(), place: placeSchema })),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
});

export class FavoriteError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

async function request(
  path: string,
  method: 'GET' | 'PUT' | 'DELETE' = 'GET',
  signal?: AbortSignal,
) {
  let response: Response;
  try {
    response = await fetch(`/api/favorites${path}`, {
      method,
      cache: 'no-store',
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(15000)])
        : AbortSignal.timeout(15000),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new FavoriteError(
      'Не удалось связаться с сервисом, попробуйте ещё раз',
      0,
    );
  }
  if (!response.ok) {
    const message =
      response.status === 401
        ? 'Войдите в аккаунт'
        : response.status === 404
          ? 'Место не найдено, откройте его карточку заново'
          : response.status === 429
            ? 'Слишком много запросов, попробуйте позже'
            : 'Не удалось обновить избранное, попробуйте ещё раз';
    throw new FavoriteError(message, response.status);
  }
  return response.status === 204
    ? null
    : (response.json().catch(() => null) as Promise<unknown>);
}

export async function listFavorites(page: number, signal?: AbortSignal) {
  const parsed = pageSchema.safeParse(
    await request(
      `?${new URLSearchParams({ page: String(page) })}`,
      'GET',
      signal,
    ),
  );
  if (!parsed.success)
    throw new FavoriteError('Не удалось получить избранные места', 502);
  return parsed.data;
}
export async function getFavorite(placeId: string, signal?: AbortSignal) {
  const parsed = statusSchema.safeParse(
    await request(`/${encodeURIComponent(placeId)}`, 'GET', signal),
  );
  if (!parsed.success || parsed.data.placeId !== placeId)
    throw new FavoriteError('Не удалось проверить избранное', 502);
  return parsed.data;
}
export async function changeFavorite({
  placeId,
  saved,
}: {
  placeId: string;
  saved: boolean;
}) {
  const value = await request(
    `/${encodeURIComponent(placeId)}`,
    saved ? 'PUT' : 'DELETE',
  );
  if (!saved) return { placeId, saved: false };
  const parsed = statusSchema.safeParse(value);
  if (!parsed.success || parsed.data.placeId !== placeId || !parsed.data.saved)
    throw new FavoriteError('Не удалось подтвердить сохранение места', 502);
  return parsed.data;
}
export const favoriteKeys = {
  all: ['favorites'] as const,
  lists: ['favorites', 'list'] as const,
  list: (page: number) => ['favorites', 'list', page] as const,
  status: (placeId: string) => ['favorites', 'status', placeId] as const,
};
