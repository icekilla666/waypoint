import { z } from 'zod';

import { citySchema } from '@/features/cities/cities.api';
import type { TripFormValues } from './trip.schema';

export const tripSchema = z.object({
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
const tripPageSchema = z.object({
  items: z.array(tripSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
});
export type Trip = z.infer<typeof tripSchema>;

export class TripError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

async function request(path: string, body?: unknown, signal?: AbortSignal) {
  let response: Response;
  try {
    response = await fetch(`/api/trips${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      cache: 'no-store',
      ...(body === undefined
        ? {}
        : {
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          }),
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(15_000)])
        : AbortSignal.timeout(15_000),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new TripError(
      'Не удалось связаться с сервисом, попробуйте ещё раз',
      0,
    );
  }
  if (!response.ok) {
    const message =
      response.status === 401
        ? 'Войдите в аккаунт'
        : response.status === 404
          ? 'Путешествие не найдено'
          : response.status === 400
            ? 'Проверьте даты, бюджет и выбранные города'
            : response.status === 403
              ? 'Запрос отклонён, обновите страницу и попробуйте снова'
              : 'Не удалось загрузить или сохранить путешествие, попробуйте позже';
    throw new TripError(message, response.status);
  }
  return response.json().catch(() => null) as Promise<unknown>;
}

export async function createTrip(input: TripFormValues) {
  const parsed = tripSchema.safeParse(
    await request('', {
      ...input,
      budget: input.budget === '' ? null : input.budget.replace(',', '.'),
    }),
  );
  if (!parsed.success)
    throw new TripError('Не удалось подтвердить создание путешествия', 502);
  return parsed.data;
}

export async function listTrips(page: number, signal?: AbortSignal) {
  const parsed = tripPageSchema.safeParse(
    await request(`?page=${page}`, undefined, signal),
  );
  if (!parsed.success)
    throw new TripError('Не удалось получить список путешествий', 502);
  return parsed.data;
}

export async function getTrip(id: string, signal?: AbortSignal) {
  const parsed = tripSchema.safeParse(
    await request(`/${encodeURIComponent(id)}`, undefined, signal),
  );
  if (!parsed.success)
    throw new TripError('Не удалось получить путешествие', 502);
  return parsed.data;
}

export const tripKeys = {
  all: ['trips'] as const,
  list: (page: number) => ['trips', 'list', page] as const,
  detail: (id: string) => ['trips', 'detail', id] as const,
};
