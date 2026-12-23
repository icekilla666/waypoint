import { z } from 'zod';

import { citySchema } from '@/features/cities/cities.api';
import { imageSchema } from '@/features/places/image.schema';
import type { TripStatus } from './trip-filters';
import type { TripFormValues } from './trip.schema';
import { tripRoleSchema } from './trip-role';

export const tripSchema = z.object({
  role: tripRoleSchema,
  id: z.uuid(),
  title: z.string(),
  startDate: z.iso.date(),
  endDate: z.iso.date(),
  currency: z.enum(['RUB', 'USD', 'EUR']),
  budget: z.string().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  cities: z.array(citySchema),
});
const tripCardSchema = tripSchema.extend({
  image: imageSchema.nullable().catch(null),
  memberCount: z.number().int().positive(),
});
export type TripSummary = z.infer<typeof tripCardSchema>;
type ListFilter = { status: TripStatus; date: string };
const tripPageSchema = z.object({
  items: z.array(tripCardSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
});
export type Trip = z.infer<typeof tripSchema>;

export class TripError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
  ) {
    super(message);
  }
}

export async function requestTrip(
  path: string,
  body?: unknown,
  signal?: AbortSignal,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE' = body === undefined
    ? 'GET'
    : 'POST',
  timeoutMs = 15_000,
) {
  let response: Response;
  try {
    response = await fetch(`/api/trips${path}`, {
      method,
      cache: 'no-store',
      ...(body === undefined
        ? {}
        : {
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          }),
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)])
        : AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new TripError(
      'Не удалось связаться с сервисом, попробуйте ещё раз',
      0,
    );
  }
  if (!response.ok) {
    const error = z
      .object({ code: z.string() })
      .safeParse(await response.json().catch(() => null));
    const message =
      error.success && error.data.code === 'DAY_ROUTE_TOO_FEW_PLACES'
        ? 'Для маршрута нужны хотя бы два мероприятия с координатами'
        : error.success && error.data.code === 'DAY_ROUTE_LIMIT'
          ? 'В одном дневном маршруте можно соединить до 20 мест'
          : error.success && error.data.code === 'ROUTE_NOT_FOUND'
            ? 'Маршрут не найден, попробуйте другой способ передвижения'
            : error.success && error.data.code === 'ROUTE_TOO_FEW_CITIES'
              ? 'Для маршрута нужны хотя бы два города'
              : error.success && error.data.code === 'TRIP_READ_ONLY'
                ? 'Путешествие доступно только для просмотра'
                : error.success && error.data.code === 'TRIP_OWNER_REQUIRED'
                  ? 'Это действие доступно только владельцу путешествия'
                  : error.success &&
                      error.data.code === 'EXPENSE_CURRENCY_LOCKED'
                    ? 'Валюту нельзя изменить, пока в путешествии есть расходы'
                    : error.success && error.data.code === 'EXPENSE_LIMIT'
                      ? 'Можно добавить до 1000 расходов в путешествие'
                      : error.success &&
                          error.data.code === 'ACTIVITIES_OUTSIDE_DATES'
                        ? 'Сначала перенесите или удалите мероприятия за пределами выбранных дат'
                        : response.status === 401
                          ? 'Войдите в аккаунт'
                          : response.status === 409
                            ? 'Путешествие уже изменено, загрузите актуальные данные'
                            : response.status === 404
                              ? 'Путешествие не найдено'
                              : response.status === 400
                                ? 'Проверьте даты, бюджет и выбранные города'
                                : response.status === 403
                                  ? 'Запрос отклонён, обновите страницу и попробуйте снова'
                                  : 'Не удалось загрузить или сохранить путешествие, попробуйте позже';
    throw new TripError(
      message,
      response.status,
      error.success ? error.data.code : undefined,
    );
  }
  if (response.status === 204) return null;
  const result: unknown = await response.json().catch(() => null);
  return result;
}

export async function createTrip(input: TripFormValues) {
  const parsed = tripSchema.safeParse(
    await requestTrip('', {
      ...input,
      budget: input.budget === '' ? null : input.budget.replace(',', '.'),
    }),
  );
  if (!parsed.success)
    throw new TripError('Не удалось подтвердить создание путешествия', 502);
  return parsed.data;
}

export async function listTrips(
  page: number,
  signal?: AbortSignal,
  filter?: ListFilter,
) {
  const params = new URLSearchParams({ page: String(page), ...filter });
  const parsed = tripPageSchema.safeParse(
    await requestTrip('?' + params, undefined, signal),
  );
  if (!parsed.success)
    throw new TripError('Не удалось получить список путешествий', 502);
  return parsed.data;
}

export async function getTrip(id: string, signal?: AbortSignal) {
  const parsed = tripSchema.safeParse(
    await requestTrip(`/${encodeURIComponent(id)}`, undefined, signal),
  );
  if (!parsed.success)
    throw new TripError('Не удалось получить путешествие', 502);
  return parsed.data;
}

export async function updateTrip(trip: Trip, input: TripFormValues) {
  const parsed = tripSchema.safeParse(
    await requestTrip(
      `/${encodeURIComponent(trip.id)}`,
      {
        ...input,
        budget: input.budget === '' ? null : input.budget.replace(',', '.'),
        updatedAt: trip.updatedAt,
      },
      undefined,
      'PATCH',
    ),
  );
  if (!parsed.success)
    throw new TripError('Не удалось подтвердить сохранение путешествия', 502);
  return parsed.data;
}

export async function deleteTrip(id: string, updatedAt: string) {
  await requestTrip(
    `/${encodeURIComponent(id)}`,
    { updatedAt },
    undefined,
    'DELETE',
  );
}

export const tripKeys = {
  sharing: (id: string) => ['trips', 'sharing', id] as const,
  budget: (id: string) => ['trips', 'budget', id] as const,
  all: ['trips'] as const,
  list: (page: number, filter?: ListFilter) =>
    ['trips', 'list', page, filter] as const,
  overview: (id: string) => ['trips', 'overview', id] as const,
  detail: (id: string) => ['trips', 'detail', id] as const,
  itinerary: (id: string) => ['trips', 'itinerary', id] as const,
  expenses: (id: string, page: number) =>
    ['trips', 'expenses', id, page] as const,
};
