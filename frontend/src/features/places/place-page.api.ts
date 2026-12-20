import { z } from 'zod';
import { TripError } from '@/features/trips/trips.api';
import { placeSchema } from './places.api';

const schema = placeSchema.extend({
  article: z
    .object({
      text: z.string().max(500_000),
      sourceUrl: z.url(),
      fetchedAt: z.iso.datetime(),
    })
    .nullable(),
});

export async function getPlacePage(id: string, signal?: AbortSignal) {
  let response: Response;
  try {
    response = await fetch(`/api/places/${encodeURIComponent(id)}`, {
      cache: 'no-store',
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(35000)])
        : AbortSignal.timeout(35000),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new TripError('Не удалось загрузить место', 0);
  }
  if (!response.ok)
    throw new TripError(
      response.status === 401
        ? 'Войдите в аккаунт'
        : response.status === 404
          ? 'Место не найдено'
          : 'Не удалось загрузить место, попробуйте ещё раз',
      response.status,
    );
  const parsed = schema.safeParse(await response.json().catch(() => null));
  if (!parsed.success || parsed.data.id !== id)
    throw new TripError('Не удалось получить данные места', 502);
  return parsed.data;
}
