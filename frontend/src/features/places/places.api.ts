import { z } from 'zod';
import { requestTrip, TripError } from '@/features/trips/trips.api';

export const imageSchema = z.object({
  url: z.url().refine((value) => {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      ((['upload.wikimedia.org', 'thumb.wikimedia.org'].includes(
        url.hostname,
      ) &&
        url.pathname.startsWith('/wikipedia/commons/')) ||
        (url.hostname === 'all.culture.ru' &&
          url.pathname.startsWith('/uploads/')) ||
        (url.hostname === 'data.opentripmap.com' &&
          url.pathname.startsWith('/images/'))) &&
      !url.username &&
      !url.password &&
      !url.port &&
      /\.(?:png|jpe?g|webp)$/i.test(url.pathname)
    );
  }),
  author: z.string().nullable(),
  license: z.string().nullable(),
  licenseUrl: z.url().nullable(),
  sourceUrl: z.url(),
});
export const placeSchema = z.object({
  id: z.uuid(),
  providerId: z.string(),
  name: z.string(),
  kinds: z.string(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  description: z.string(),
  descriptionUrl: z.url().nullable(),
  sourceUrl: z.url(),
  image: imageSchema.nullable(),
  fetchedAt: z.iso.datetime(),
});
const searchSchema = z.object({
  cityId: z.uuid(),
  radiusMeters: z.number().positive(),
  items: z.array(
    placeSchema
      .pick({
        providerId: true,
        name: true,
        kinds: true,
        latitude: true,
        longitude: true,
      })
      .extend({ distanceMeters: z.number().nonnegative().nullable() }),
  ),
});
export type Place = z.infer<typeof placeSchema>;
export const placeCategories = {
  interesting_places: 'Все места',
  museums: 'Музеи',
  historic: 'История',
  architecture: 'Архитектура',
  natural: 'Природа',
} as const;
export type PlaceSearch = {
  cityId: string;
  query: string;
  category: keyof typeof placeCategories;
};

async function request(path: string, signal?: AbortSignal, timeoutMs = 15_000) {
  try {
    return await requestTrip(path, undefined, signal, 'GET', timeoutMs);
  } catch (error) {
    if (error instanceof TripError && error.status === 503)
      throw new TripError(
        'Поиск достопримечательностей временно недоступен, попробуйте позже',
        503,
      );
    if (error instanceof TripError && error.status === 429)
      throw new TripError(
        'Слишком много запросов, попробуйте ещё раз позже',
        429,
      );
    if (error instanceof TripError && error.status === 404)
      throw new TripError(
        'Путешествие, город или место больше недоступны, обновите страницу',
        404,
      );
    if (error instanceof TripError && error.status === 400)
      throw new TripError(
        'Выберите город и введите не меньше 3 символов для поиска по названию',
        400,
      );
    throw error;
  }
}

export async function searchPlaces(
  tripId: string,
  input: PlaceSearch,
  signal?: AbortSignal,
) {
  const parsed = searchSchema.safeParse(
    await request(
      `/${encodeURIComponent(tripId)}/places?${new URLSearchParams(input)}`,
      signal,
    ),
  );
  if (!parsed.success || parsed.data.cityId !== input.cityId)
    throw new TripError('Не удалось получить результаты поиска', 502);
  return parsed.data;
}
export async function getPlace(
  tripId: string,
  cityId: string,
  providerId: string,
  signal?: AbortSignal,
) {
  const parsed = placeSchema.safeParse(
    await request(
      `/${encodeURIComponent(tripId)}/places/${encodeURIComponent(providerId)}?${new URLSearchParams({ cityId })}`,
      signal,
      25_000,
    ),
  );
  if (!parsed.success || parsed.data.providerId !== providerId)
    throw new TripError('Не удалось получить карточку места', 502);
  return parsed.data;
}
