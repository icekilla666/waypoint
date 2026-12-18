import { z } from 'zod';

export const citySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  country: z.string().nullable(),
  countryCode: z.string().nullable(),
  region: z.string().nullable(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});
export type City = z.infer<typeof citySchema>;

export class CitySearchError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

export async function searchCities(
  query: string,
  signal?: AbortSignal,
): Promise<City[]> {
  let response: Response;
  try {
    response = await fetch(`/api/cities?${new URLSearchParams({ query })}`, {
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(15_000)])
        : AbortSignal.timeout(15_000),
      cache: 'no-store',
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new CitySearchError('Не удалось связаться с поиском городов', 0);
  }
  if (!response.ok)
    throw new CitySearchError(
      response.status === 429
        ? 'Поиск временно ограничен, попробуйте немного позже'
        : 'Поиск городов временно недоступен',
      response.status,
    );
  const result = z
    .array(citySchema)
    .safeParse(await response.json().catch(() => null));
  if (!result.success)
    throw new CitySearchError('Не удалось получить результаты поиска', 502);
  return result.data;
}
