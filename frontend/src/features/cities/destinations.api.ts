import { z } from 'zod';
import { TripError } from '@/features/trips/trips.api';
import { citySchema, CitySearchError, searchCities } from './cities.api';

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

const catalogSchema = z.object({
  items: citySchema.array(),
  countries: z.string().array(),
  hasMore: z.boolean(),
});

export async function listDestinations(
  page: number,
  country: string,
  signal: AbortSignal,
) {
  const params = new URLSearchParams({ page: String(page) });
  if (country) params.set('country', country);
  const result = catalogSchema.safeParse(
    await requestDestination('?' + params, signal),
  );
  if (!result.success)
    throw new TripError('Не удалось получить список направлений', 502);
  return result.data;
}

export async function findDestinations(query: string, signal: AbortSignal) {
  try {
    const items = await searchCities(query, signal);
    const countries = [
      ...new Set(items.flatMap((city) => (city.country ? [city.country] : []))),
    ].sort((a, b) => a.localeCompare(b, 'ru'));
    return { items, countries, hasMore: false };
  } catch (error) {
    if (error instanceof CitySearchError)
      throw new TripError(error.message, error.status);
    throw error;
  }
}
