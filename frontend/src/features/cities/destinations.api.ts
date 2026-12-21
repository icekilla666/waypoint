import { z } from 'zod';
import { TripError } from '@/features/trips/trips.api';
import { citySchema } from './cities.api';

export async function requestDestination(
  path: string,
  signal?: AbortSignal,
  timeoutMs = 15_000,
): Promise<unknown> {
  const timeout = AbortSignal.timeout(timeoutMs);
  let response: Response;
  try {
    response = await fetch('/api/destinations' + path, {
      cache: 'no-store',
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new TripError('Не удалось связаться с сервисом', 0);
  }
  if (!response.ok) {
    const message =
      response.status === 401
        ? 'Войдите в аккаунт'
        : response.status === 404
          ? 'Город или место не найдены'
          : response.status === 429
            ? 'Слишком много запросов, попробуйте позже'
            : 'Не удалось загрузить направление';
    throw new TripError(message, response.status);
  }
  return response.json().catch(() => null);
}

export async function getDestination(id: string, signal: AbortSignal) {
  const result = citySchema.safeParse(
    await requestDestination('/' + encodeURIComponent(id), signal),
  );
  if (!result.success || result.data.id !== id)
    throw new TripError('Не удалось получить данные города', 502);
  return result.data;
}

export const destinationId = z.uuidv4();
